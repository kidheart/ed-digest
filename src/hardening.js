'use strict';

/**
 * Production hardening for packaged builds.
 * Defense-in-depth against casual reverse engineering / tampering —
 * not DRM. Electron apps remain inspectable by determined attackers.
 */

const path = require('path');
const { app, session } = require('electron');

function isPackaged() {
  return Boolean(app?.isPackaged);
}

/** Block common debugger / dump env tricks when packaged. */
function assertSafeLaunchEnvironment() {
  if (!isPackaged()) return { ok: true };

  if (process.env.ELECTRON_RUN_AS_NODE === '1' || process.env.ELECTRON_RUN_AS_NODE === 'true') {
    return { ok: false, reason: 'ELECTRON_RUN_AS_NODE is not allowed in packaged builds' };
  }

  // Refuse loading if someone replaced app.asar with a plain app/ directory tree.
  const execDir = path.dirname(process.execPath);
  const resources = process.resourcesPath || path.join(execDir, 'resources');
  const asarPath = path.join(resources, 'app.asar');
  try {
    const fs = require('fs');
    if (!fs.existsSync(asarPath)) {
      return { ok: false, reason: 'app.asar missing — refused to start from unpacked tree' };
    }
  } catch {
    /* ignore fs errors; Electron fuses still apply */
  }

  return { ok: true };
}

function productionWebPreferences(extra = {}) {
  const packaged = isPackaged();
  return {
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    // Packaged: hide DevTools chrome; unpack/dev still allow inspection.
    devTools: !packaged,
    ...extra,
  };
}

/** Block DevTools shortcuts and detach attempts in packaged builds. */
function attachWindowHardening(win) {
  if (!isPackaged() || !win || win.isDestroyed()) return;

  win.webContents.on('devtools-opened', () => {
    try { win.webContents.closeDevTools(); } catch { /* ignore */ }
  });

  win.webContents.on('before-input-event', (event, input) => {
    const key = String(input.key || '').toLowerCase();
    const ctrl = input.control || input.meta;
    const isDevtools =
      key === 'f12' ||
      (ctrl && input.shift && (key === 'i' || key === 'j' || key === 'c')) ||
      (ctrl && key === 'u');
    if (isDevtools) event.preventDefault();
  });
}

/** Strip permission prompts that aid drive-by abuse. */
function tightenSessionPermissions() {
  if (!isPackaged()) return;
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });
}

module.exports = {
  isPackaged,
  assertSafeLaunchEnvironment,
  productionWebPreferences,
  attachWindowHardening,
  tightenSessionPermissions,
};
