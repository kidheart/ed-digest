const { app } = require('electron');
const { logger } = require('./logger');
const { UPDATE_FEED_URL } = require('./endpoints');

/**
 * Update feed URL for electron-updater (generic provider).
 * Upload these files on each release into that folder:
 *   latest.yml
 *   Ed Digest-<version>-Windows-x64.exe
 *   Ed Digest-<version>-Windows-x64.exe.blockmap
 *
 * Set UPDATE_FEED_URL in src/endpoints.js after you create your own OSS/COS/R2.
 * Example Aliyun URLs are placeholders — they are not yours until you create the bucket.
 */
const DEFAULT_FEED_URL = UPDATE_FEED_URL || '';

let autoUpdater = null;
let getSettingsRef = () => ({});
let status = {
  state: 'idle',
  version: null,
  percent: 0,
  message: '',
  error: '',
  checkedAt: null,
};
let sendStatus = () => {};

function resolveFeedUrl() {
  const settings = getSettingsRef?.() || {};
  return String(settings.update?.feedUrl || DEFAULT_FEED_URL || '').trim().replace(/\/$/, '');
}

function getStatus() {
  return {
    ...status,
    currentVersion: app.getVersion(),
    packaged: app.isPackaged,
    feedConfigured: Boolean(resolveFeedUrl()),
  };
}

function emit(partial) {
  status = { ...status, ...partial, checkedAt: new Date().toISOString() };
  try { sendStatus(getStatus()); } catch { /* ignore */ }
}

function setupUpdater({ getSettings, broadcast }) {
  getSettingsRef = typeof getSettings === 'function' ? getSettings : () => ({});
  sendStatus = typeof broadcast === 'function' ? broadcast : () => {};

  if (!app.isPackaged) {
    emit({ state: 'dev', message: 'Development build — auto-update is disabled.' });
    return { getStatus, checkForUpdates: async () => getStatus(), quitAndInstall: () => false };
  }

  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (error) {
    logger.error('updater', 'failed to load electron-updater', error);
    emit({ state: 'error', error: error.message });
    return { getStatus, checkForUpdates: async () => getStatus(), quitAndInstall: () => false };
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;

  const feed = resolveFeedUrl();
  if (feed) autoUpdater.setFeedURL({ provider: 'generic', url: feed });

  autoUpdater.on('checking-for-update', () => {
    emit({ state: 'checking', message: 'Checking for updates…', error: '' });
  });
  autoUpdater.on('update-available', (info) => {
    emit({
      state: 'available',
      version: info.version,
      message: `Update ${info.version} available — downloading in background.`,
      error: '',
    });
    logger.info('updater', `update available: ${info.version}`);
  });
  autoUpdater.on('update-not-available', () => {
    emit({ state: 'current', message: 'You are on the latest version.', error: '' });
  });
  autoUpdater.on('download-progress', (progress) => {
    emit({
      state: 'downloading',
      percent: Math.round(progress.percent || 0),
      message: `Downloading update… ${Math.round(progress.percent || 0)}%`,
    });
  });
  autoUpdater.on('update-downloaded', (info) => {
    emit({
      state: 'ready',
      version: info.version,
      percent: 100,
      message: `Version ${info.version} ready. Restart to install.`,
      error: '',
    });
    logger.info('updater', `update downloaded: ${info.version}`);
  });
  autoUpdater.on('error', (error) => {
    emit({ state: 'error', error: error?.message || String(error), message: 'Update check failed.' });
    logger.warn('updater', error?.message || error);
  });

  async function checkForUpdates(manual = false) {
    const settings = getSettingsRef?.() || {};
    if (settings.update?.autoCheck === false && !manual) {
      emit({ state: 'idle', message: 'Automatic update checks are off.' });
      return getStatus();
    }
    const nextFeed = resolveFeedUrl();
    if (!nextFeed) {
      emit({
        state: 'error',
        error: 'update_feed_not_configured',
        message: 'Update feed URL is not configured yet.',
      });
      return getStatus();
    }
    try {
      autoUpdater.autoDownload = settings.update?.autoDownload !== false;
      autoUpdater.setFeedURL({ provider: 'generic', url: nextFeed });
      await autoUpdater.checkForUpdates();
    } catch (error) {
      emit({ state: 'error', error: error.message, message: 'Update check failed.' });
    }
    return getStatus();
  }

  function quitAndInstall() {
    if (status.state !== 'ready') return false;
    setImmediate(() => autoUpdater.quitAndInstall(false, true));
    return true;
  }

  setTimeout(() => { void checkForUpdates(false); }, 12_000);
  setInterval(() => { void checkForUpdates(false); }, 6 * 60 * 60 * 1000);

  return { getStatus, checkForUpdates, quitAndInstall };
}

module.exports = {
  setupUpdater,
  DEFAULT_FEED_URL,
};
