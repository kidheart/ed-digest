const { app, BrowserWindow, ipcMain, safeStorage, shell, dialog, Notification } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('./src/store');
const { runDigest, initializeBaseline, scanEdCourses } = require('./src/digest');
const { testProvider, answerKnowledge } = require('./src/summarizer');
const { listProviders } = require('./src/providers');
const { startLocalApi } = require('./src/localApi');
const { actionToIcs } = require('./src/calendar');
const { applyPriorityPreferences } = require('./src/attention');
const { logger } = require('./src/logger');
const {
  writeCrashReport,
  createDiagnosticPackage,
  uploadDiagnosticPackage,
  buildMailto,
  resolveUploadUrl,
} = require('./src/diagnostics');
const { setupUpdater, DEFAULT_FEED_URL } = require('./src/updater');
const { FEEDBACK_EMAIL } = require('./src/endpoints');
const {
  assertSafeLaunchEnvironment,
  productionWebPreferences,
  attachWindowHardening,
  tightenSessionPermissions,
} = require('./src/hardening');

let win = null;
let store = null;
let running = false;
let lastScheduledKey = '';
let localApiServer = null;
let updater = null;

function broadcast(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function captureCrash(kind, error, extras = {}) {
  const payload = {
    kind,
    message: error?.message || String(error || 'unknown'),
    stack: error?.stack || '',
    ...extras,
  };
  logger.error('crash', `[${kind}] ${payload.message}`, payload.stack || '');
  const allowPersist = Boolean(store?.getSettings?.()?.privacy?.crashReports);
  if (allowPersist) {
    try {
      writeCrashReport(app.getPath('userData'), payload);
    } catch (writeError) {
      logger.error('crash', 'failed to persist crash report', writeError);
    }
  }
  broadcast('app-error', {
    kind,
    message: payload.message,
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    title: 'Ed Digest',
    backgroundColor: '#f5f7fb',
    webPreferences: productionWebPreferences({
      preload: path.join(__dirname, 'preload.js'),
    }),
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.setMenuBarVisibility(false);
  attachWindowHardening(win);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (url === win.webContents.getURL()) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
  });
}

function progress(event) {
  const payload = typeof event === 'string' ? { message: event } : event;
  if (win && !win.isDestroyed()) win.webContents.send('progress', payload);
}

function notifyRun(result, reason) {
  if (reason === '手动触发' || !Notification.isSupported()) return;
  const attention = store.getAttention();
  const selected = result.digests.flatMap((digest) =>
    (digest.threadSummaries || []).map((thread) => {
      const enriched = applyPriorityPreferences(thread, digest.courseId, attention);
      return { thread: enriched, digest };
    })).filter(({ thread }) => {
    if (thread.attention?.isRead || thread.attention?.isSnoozed) return false;
    const threadState = thread.attention || {};
    if (threadState.notifyMode === 'staff-only' && !['staff', 'mixed'].includes(thread.sourceLevel)) return false;
    if (threadState.notifyMode === 'answer-change' && (!thread.changeSummary || thread.sourceLevel === 'unresolved')) return false;
    return (thread.priority === 'urgent' && attention.notificationPolicy.urgent) ||
      (thread.priority === 'important' && attention.notificationPolicy.important);
  });
  if (!selected.length) return;
  const notification = new Notification({
    title: selected.some(({ thread }) => thread.priority === 'urgent')
      ? `Ed Digest · ${selected.length} 条紧急更新`
      : `Ed Digest · ${selected.length} 条重要更新`,
    body: selected.slice(0, 3).map(({ thread, digest }) =>
      `${digest.courseCode || digest.title}：${thread.oneLine}`).join('\n'),
    silent: false,
  });
  notification.on('click', () => {
    if (win?.isMinimized()) win.restore();
    win?.show();
    win?.focus();
  });
  notification.show();
}

async function doRun(reason) {
  if (running) return { ok: false, error: '已有任务在运行中' };
  const settings = store.getSettings();
  if (!settings.onboardingComplete) return { ok: false, error: '请先完成首次使用向导' };
  if (!settings.edToken) return { ok: false, error: '请先填写 Ed Token' };

  running = true;
  progress({ stage: 'start', message: `开始检查（${reason}）…` });
  try {
    const result = await runDigest(settings, store.getState(), progress);
    store.saveDigests(result.digests);
    store.saveState(result.newState);
    store.saveRun(result.run);
    notifyRun(result, reason);
    progress({
      stage: 'complete',
      message: result.run.updatedThreads
        ? `完成：${result.run.updatedThreads} 个帖子有更新`
        : '完成：没有新帖子或新回复',
    });
    if (win && !win.isDestroyed()) win.webContents.send('digests-ready', result.run);
    return { ok: true, run: result.run };
  } catch (error) {
    logger.error('run', error);
    captureCrash('run', error, { reason });
    progress({ stage: 'error', message: `失败：${error.message}` });
    return { ok: false, error: error.message };
  } finally {
    running = false;
  }
}

function restartLocalApi() {
  if (localApiServer) {
    localApiServer.close();
    localApiServer = null;
  }
  localApiServer = startLocalApi({
    store,
    runNow: doRun,
    listProviders,
    askKnowledge: async (query, options = {}) => {
      const settings = store.getSettings();
      if (!settings.aiApiKey && settings.ai?.providerId !== 'ollama') throw new Error('请先配置摘要模型');
      const results = store.searchKnowledge(query, { ...options, limit: 20 });
      if (!results.length) return { answer: '', confidence: 'low', sources: [], results: [] };
      return {
        ...(await answerKnowledge(settings.ai, settings.aiApiKey, query, results, settings.summaryLanguage)),
        results,
      };
    },
    onStatus: (message) => progress({ stage: 'api', message }),
  });
}

function startScheduler() {
  setInterval(() => {
    const settings = store.getSettings();
    if (!settings.onboardingComplete || !settings.schedule?.enabled) return;
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const key = `${now.toDateString()}|${hhmm}`;
    if (!(settings.schedule.times || []).includes(hhmm)) return;
    if (lastScheduledKey === key) return;
    // Do not burn the slot while another run is in progress; retry within the same minute.
    if (running) return;
    lastScheduledKey = key;
    void doRun('定时任务');
  }, 30 * 1000);
}

process.on('uncaughtException', (error) => {
  logger.error('uncaughtException', error);
  try { captureCrash('uncaughtException', error); } catch { /* ignore */ }
});
process.on('unhandledRejection', (reason) => {
  const error = reason instanceof Error ? reason : new Error(String(reason));
  logger.error('unhandledRejection', error);
  try { captureCrash('unhandledRejection', error); } catch { /* ignore */ }
});

app.whenReady().then(() => {
  logger.init(app.getPath('userData'));
  const launchGate = assertSafeLaunchEnvironment();
  if (!launchGate.ok) {
    logger.error('hardening', launchGate.reason);
    dialog.showErrorBox('Ed Digest', `安装包完整性检查失败：${launchGate.reason}`);
    app.quit();
    return;
  }
  tightenSessionPermissions();
  logger.info('app', `starting Ed Digest v${app.getVersion()} packaged=${app.isPackaged}`);

  store = new Store(app.getPath('userData'), safeStorage);
  store.getSettings();
  createWindow();
  startScheduler();
  restartLocalApi();

  updater = setupUpdater({
    getSettings: () => store.getSettings(),
    broadcast: (payload) => broadcast('update-status', payload),
  });

  const state = store.getState();
  const settings = store.getSettings();
  if (settings.onboardingComplete && settings.edToken) {
    const last = state.lastRun ? new Date(state.lastRun).getTime() : 0;
    if (Date.now() - last > 12 * 3600 * 1000) {
      setTimeout(() => doRun('启动补跑'), 5000);
    }
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (localApiServer) localApiServer.close();
  logger.info('app', 'quitting');
});

ipcMain.handle('get-settings', () => store.getSettings());
ipcMain.handle('get-providers', () => listProviders());
ipcMain.handle('get-courses', () => store.getCourses());
ipcMain.handle('get-last-run', () => store.getLastRun());
ipcMain.handle('save-settings', (_event, settings) => {
  store.saveSettings(settings);
  restartLocalApi();
  return { ok: true };
});
ipcMain.handle('scan-courses', async (_event, { token }) => {
  try {
    const result = await scanEdCourses(token);
    store.saveCourses(result.courses);
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('test-provider', async (_event, { ai, apiKey }) => {
  try {
    return await testProvider(ai, apiKey);
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('complete-onboarding', async (_event, settings) => {
  try {
    if (!settings.edToken) throw new Error('请填写 Ed Token');
    if (!settings.selectedCourseIds?.length) throw new Error('请至少选择一门课程');
    const previous = store.getSettings();
    const previousIds = new Set((previous.selectedCourseIds || []).map(String));
    const addedIds = (settings.selectedCourseIds || []).filter((id) => !previousIds.has(String(id)));
    settings.onboardingComplete = true;
    settings.localApiToken ||= previous.localApiToken;
    store.saveSettings(settings);
    if (settings.initialSyncMode === 'fromNow' && (!previous.onboardingComplete || addedIds.length)) {
      const baselineSettings = {
        ...settings,
        selectedCourseIds: previous.onboardingComplete ? addedIds : settings.selectedCourseIds,
      };
      const state = await initializeBaseline(baselineSettings, store.getState(), progress);
      store.saveState(state);
    }
    restartLocalApi();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('run-now', () => doRun('手动触发'));
ipcMain.handle('list-digests', (_event, courseId) => store.listDigests(courseId));
ipcMain.handle('get-digest', (_event, id) => store.getDigest(id));
ipcMain.handle('get-priority-feed', (_event, hours) => store.listPriorityFeed(hours));
ipcMain.handle('get-actions', () => store.listActions());
ipcMain.handle('get-attention', () => store.getAttention());
ipcMain.handle('update-thread-attention', (_event, { key, patch }) => {
  try {
    return { ok: true, attention: store.updateThreadAttention(key, patch) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('toggle-completed-action', (_event, { key, actionId }) => {
  try {
    return { ok: true, attention: store.toggleCompletedAction(key, actionId) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('mark-feed-viewed', (_event, keys) => ({
  ok: true,
  attention: store.markFeedViewed(Array.isArray(keys) ? keys : []),
}));
ipcMain.handle('update-course-rule', (_event, { courseId, rule }) => ({
  ok: true,
  rule: store.updateCourseRule(courseId, rule),
}));
ipcMain.handle('update-notification-policy', (_event, policy) => ({
  ok: true,
  policy: store.updateNotificationPolicy(policy),
}));
ipcMain.handle('search-knowledge', (_event, { query, options }) => ({
  ok: true,
  results: store.searchKnowledge(query, options || {}),
}));
ipcMain.handle('ask-knowledge', async (_event, { query, options }) => {
  try {
    const settings = store.getSettings();
    if (!settings.aiApiKey && settings.ai?.providerId !== 'ollama') throw new Error('请先配置摘要模型');
    const results = store.searchKnowledge(query, { ...(options || {}), limit: 20 });
    if (!results.length) return { ok: true, answer: '', confidence: 'low', sources: [], results: [] };
    const answer = await answerKnowledge(
      settings.ai,
      settings.aiApiKey,
      query,
      results,
      settings.summaryLanguage,
    );
    return { ok: true, ...answer, results };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('export-action-calendar', async (_event, { action, context }) => {
  try {
    const ics = actionToIcs(action, context);
    const suggested = `${String(action.title || 'ed-digest-action').replace(/[<>:"/\\|?*]+/g, '-').slice(0, 70)}.ics`;
    const result = await dialog.showSaveDialog(win, {
      title: '导出到日历',
      defaultPath: suggested,
      filters: [{ name: 'Calendar event', extensions: ['ics'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(result.filePath, ics, 'utf8');
    return { ok: true, filePath: result.filePath };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('ignore-thread', (_event, thread) => {
  try {
    return { ok: true, ignoredThreads: store.ignoreThread(thread) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('restore-thread', (_event, key) => {
  try {
    return { ok: true, ignoredThreads: store.restoreThread(key) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});
ipcMain.handle('app-info', () => ({
  version: app.getVersion(),
  feedbackEmail: FEEDBACK_EMAIL,
  feedbackUploadConfigured: Boolean(resolveUploadUrl(store)),
  updateFeedUrl: store.getSettings().update?.feedUrl || DEFAULT_FEED_URL,
  updateFeedConfigured: Boolean(String(store.getSettings().update?.feedUrl || DEFAULT_FEED_URL || '').trim()),
  apiUrl: `http://127.0.0.1:${store.getSettings().localApi.port}/api/v1`,
  lanUrls: store.getSettings().localApi.allowLan
    ? Object.values(os.networkInterfaces()).flat().filter((item) =>
      item && item.family === 'IPv4' && !item.internal)
      .map((item) => `http://${item.address}:${store.getSettings().localApi.port}/api/v1`)
    : [],
}));

ipcMain.handle('report-renderer-error', (_event, payload = {}) => {
  const error = new Error(payload.message || 'Renderer error');
  error.stack = payload.stack || error.stack;
  captureCrash(payload.kind || 'renderer', error, {
    source: payload.source || '',
    lineno: payload.lineno || 0,
    colno: payload.colno || 0,
  });
  return { ok: true };
});

ipcMain.handle('prepare-feedback', async (_event, { note } = {}) => {
  try {
    const result = await createDiagnosticPackage({ store, userNote: note || '' });
    if (result.zipPath) shell.showItemInFolder(result.zipPath);
    else if (result.folderPath) shell.openPath(result.folderPath);
    return result;
  } catch (error) {
    logger.error('feedback', error);
    return { ok: false, error: error.message, email: FEEDBACK_EMAIL, mailto: buildMailto({ note }) };
  }
});

ipcMain.handle('upload-feedback', async (_event, { note } = {}) => {
  try {
    return await uploadDiagnosticPackage({ store, userNote: note || '' });
  } catch (error) {
    logger.error('feedback-upload', error);
    return { ok: false, error: error.message, email: FEEDBACK_EMAIL };
  }
});

ipcMain.handle('open-feedback-email', async (_event, { note, attachmentHint } = {}) => {
  const mailto = buildMailto({ note, attachmentHint });
  await shell.openExternal(mailto);
  return { ok: true, email: FEEDBACK_EMAIL, mailto };
});

ipcMain.handle('get-update-status', () => updater?.getStatus?.() || {
  state: 'idle',
  currentVersion: app.getVersion(),
  packaged: app.isPackaged,
});

ipcMain.handle('check-for-updates', async () => {
  if (!updater) return { state: 'error', error: 'Updater not ready' };
  return updater.checkForUpdates(true);
});

ipcMain.handle('install-update', () => {
  if (!updater) return { ok: false };
  return { ok: updater.quitAndInstall() };
});

ipcMain.handle('reveal-path', (_event, targetPath) => {
  if (!targetPath || typeof targetPath !== 'string') return { ok: false };
  shell.showItemInFolder(targetPath);
  return { ok: true };
});
