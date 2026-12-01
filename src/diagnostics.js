const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { promisify } = require('util');
const { app } = require('electron');
const { logger, redactText } = require('./logger');
const { FEEDBACK_EMAIL, FEEDBACK_UPLOAD_URL } = require('./endpoints');

const execFileAsync = promisify(execFile);

function stamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function collectSystemInfo(store) {
  const settings = store?.getSettings?.() || {};
  const lastRun = store?.getLastRun?.() || null;
  return {
    app: {
      name: app.getName(),
      version: app.getVersion(),
      locale: app.getLocale(),
      isPackaged: app.isPackaged,
      path: app.getAppPath(),
    },
    system: {
      platform: process.platform,
      arch: process.arch,
      release: os.release(),
      version: os.version?.() || '',
      cpus: os.cpus()?.[0]?.model || '',
      totalMemMb: Math.round(os.totalmem() / (1024 * 1024)),
      freeMemMb: Math.round(os.freemem() / (1024 * 1024)),
    },
    runtime: {
      node: process.versions.node,
      electron: process.versions.electron,
      chrome: process.versions.chrome,
    },
    settingsPublic: {
      interfaceLanguage: settings.interfaceLanguage,
      summaryLanguage: settings.summaryLanguage,
      edRegion: settings.edRegion,
      schedule: settings.schedule,
      ai: {
        providerId: settings.ai?.providerId,
        model: settings.ai?.model,
        baseUrl: settings.ai?.baseUrl,
        hasApiKey: Boolean(settings.aiApiKey),
      },
      hasEdToken: Boolean(settings.edToken),
      selectedCourseCount: (settings.selectedCourseIds || []).length,
      ignoredThreadCount: (settings.ignoredThreads || []).length,
      localApi: {
        enabled: settings.localApi?.enabled,
        port: settings.localApi?.port,
        allowLan: settings.localApi?.allowLan,
      },
      crashReportsOptIn: Boolean(settings.privacy?.crashReports),
      autoUpdate: settings.update || null,
    },
    lastRun: lastRun ? {
      createdAt: lastRun.createdAt,
      updatedThreads: lastRun.updatedThreads,
      errors: (lastRun.errors || []).slice(0, 20).map((item) => redactText(
        typeof item === 'string' ? item : JSON.stringify(item),
      )),
      aiUsage: lastRun.aiUsage || null,
    } : null,
    generatedAt: new Date().toISOString(),
    feedbackEmail: FEEDBACK_EMAIL,
  };
}

function writeCrashReport(userDataPath, payload) {
  const dir = path.join(userDataPath, 'crash-reports');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `crash-${stamp()}.json`);
  const body = {
    ...payload,
    message: redactText(payload.message || ''),
    stack: redactText(payload.stack || ''),
    capturedAt: new Date().toISOString(),
  };
  fs.writeFileSync(file, JSON.stringify(body, null, 2), 'utf8');
  logger.error('crash', body.message || 'crash captured', body.stack || '');
  return file;
}

function listCrashReports(userDataPath, limit = 10) {
  const dir = path.join(userDataPath, 'crash-reports');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const full = path.join(dir, name);
      return { name, full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, limit);
}

async function zipFolder(sourceDir, zipPath) {
  if (process.platform === 'win32') {
    const script = `Compress-Archive -Path (Join-Path -Path '${sourceDir.replace(/'/g, "''")}' -ChildPath '*') -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`;
    await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true,
      maxBuffer: 8 * 1024 * 1024,
    });
    return;
  }
  await execFileAsync('zip', ['-r', '-q', zipPath, '.'], { cwd: sourceDir });
}

function writeDiagnosticContents(workDir, { store, userNote = '' }) {
  const userData = app.getPath('userData');
  const info = collectSystemInfo(store);
  info.userNote = String(userNote || '').slice(0, 4000);
  fs.writeFileSync(path.join(workDir, 'system-info.json'), JSON.stringify(info, null, 2), 'utf8');
  fs.writeFileSync(path.join(workDir, 'recent-log.txt'), `${logger.readRecentLines(300)}\n`, 'utf8');

  const crashDir = path.join(workDir, 'crash-reports');
  fs.mkdirSync(crashDir, { recursive: true });
  for (const crash of listCrashReports(userData, 8)) {
    try {
      const raw = fs.readFileSync(crash.full, 'utf8');
      fs.writeFileSync(path.join(crashDir, crash.name), redactText(raw), 'utf8');
    } catch {
      // skip
    }
  }

  const readme = [
    'Ed Digest diagnostic package',
    '============================',
    '',
    `Feedback email: ${FEEDBACK_EMAIL}`,
    `App version: ${app.getVersion()}`,
    `Generated: ${new Date().toISOString()}`,
    '',
    'This archive contains redacted logs and system info only.',
    'Tokens, API keys, and passwords are stripped before packaging.',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(workDir, 'README.txt'), readme, 'utf8');
}

async function buildDiagnosticZip({ store, userNote = '' }) {
  const folderName = `Ed-Digest-Diagnostics-${stamp()}`;
  const workDir = path.join(os.tmpdir(), folderName);
  const zipPath = path.join(os.tmpdir(), `${folderName}.zip`);
  fs.rmSync(workDir, { recursive: true, force: true });
  fs.rmSync(zipPath, { force: true });
  fs.mkdirSync(workDir, { recursive: true });
  writeDiagnosticContents(workDir, { store, userNote });
  await zipFolder(workDir, zipPath);
  fs.rmSync(workDir, { recursive: true, force: true });
  return {
    zipPath,
    fileName: `${folderName}.zip`,
    cleanup: () => {
      try { fs.rmSync(zipPath, { force: true }); } catch { /* ignore */ }
    },
  };
}

async function createDiagnosticPackage({ store, userNote = '', desktopPath }) {
  const desktop = desktopPath || app.getPath('desktop');
  try {
    const built = await buildDiagnosticZip({ store, userNote });
    const zipPath = path.join(desktop, built.fileName);
    fs.copyFileSync(built.zipPath, zipPath);
    built.cleanup();
    logger.info('diagnostics', `package created: ${zipPath}`);
    return {
      ok: true,
      zipPath,
      folderPath: null,
      email: FEEDBACK_EMAIL,
      mailto: buildMailto({ note: userNote, attachmentHint: zipPath }),
    };
  } catch (error) {
    const folderName = `Ed-Digest-Diagnostics-${stamp()}`;
    const fallbackDir = path.join(desktop, folderName);
    fs.mkdirSync(fallbackDir, { recursive: true });
    writeDiagnosticContents(fallbackDir, { store, userNote });
    logger.warn('diagnostics', 'zip failed, copied folder instead', error.message);
    return {
      ok: true,
      zipPath: null,
      folderPath: fallbackDir,
      email: FEEDBACK_EMAIL,
      mailto: buildMailto({ note: userNote, attachmentHint: fallbackDir }),
    };
  }
}

function resolveUploadUrl(store) {
  const fromSettings = String(store?.getSettings?.()?.feedback?.uploadUrl || '').trim();
  return fromSettings || FEEDBACK_UPLOAD_URL || '';
}

async function uploadDiagnosticPackage({ store, userNote = '', uploadToken = '' }) {
  const uploadUrl = resolveUploadUrl(store);
  if (!uploadUrl) {
    return {
      ok: false,
      error: 'feedback_upload_not_configured',
      email: FEEDBACK_EMAIL,
      mailto: buildMailto({ note: userNote }),
    };
  }

  let built;
  try {
    built = await buildDiagnosticZip({ store, userNote });
  } catch (error) {
    logger.error('feedback-upload', 'failed to build zip', error);
    return { ok: false, error: error.message, email: FEEDBACK_EMAIL };
  }

  try {
    const bytes = fs.readFileSync(built.zipPath);
    const form = new FormData();
    form.append('note', String(userNote || '').slice(0, 4000));
    form.append('version', app.getVersion());
    form.append('platform', `${process.platform} ${os.release()}`);
    form.append('hostname', os.hostname());
    form.append('file', new Blob([bytes], { type: 'application/zip' }), built.fileName);

    const headers = {};
    const token = uploadToken || store?.getSettings?.()?.feedback?.uploadToken || '';
    if (token) headers['x-ed-digest-token'] = token;

    const response = await fetch(uploadUrl, { method: 'POST', body: form, headers });
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* ignore */ }
    if (!response.ok || json?.ok === false) {
      const message = json?.error || text || `HTTP ${response.status}`;
      logger.warn('feedback-upload', message);
      return { ok: false, error: message, email: FEEDBACK_EMAIL, status: response.status };
    }
    logger.info('feedback-upload', `uploaded ${built.fileName} -> ${json?.id || 'ok'}`);
    return {
      ok: true,
      id: json?.id || '',
      message: json?.message || 'uploaded',
      email: FEEDBACK_EMAIL,
    };
  } catch (error) {
    logger.error('feedback-upload', error);
    return { ok: false, error: error.message, email: FEEDBACK_EMAIL };
  } finally {
    built?.cleanup?.();
  }
}

function buildMailto({ note = '', attachmentHint = '' } = {}) {
  const subject = encodeURIComponent(`Ed Digest bug report · v${app.getVersion()}`);
  const body = encodeURIComponent([
    '请简要描述问题：',
    note || '（在此填写复现步骤与期望结果）',
    '',
    '---',
    `应用版本：${app.getVersion()}`,
    `系统：${process.platform} ${os.release()}`,
    attachmentHint ? `诊断包路径：${attachmentHint}` : '（若一键上传失败，可附上桌面诊断包）',
    '',
    '诊断包已脱敏，不含 Token / API Key。',
  ].join('\n'));
  return `mailto:${FEEDBACK_EMAIL}?subject=${subject}&body=${body}`;
}

module.exports = {
  collectSystemInfo,
  writeCrashReport,
  listCrashReports,
  createDiagnosticPackage,
  uploadDiagnosticPackage,
  buildMailto,
  resolveUploadUrl,
  FEEDBACK_EMAIL,
};
