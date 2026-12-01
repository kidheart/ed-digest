# Changelog

All notable releases are archived under `release/<version>/` with a `RELEASE.json`
timestamp manifest. Times below use Asia/Shanghai unless noted.

## [0.6.0-tauri] — 2026-07-31

### Changed
- Desktop engine rewritten to **Tauri 2 + Rust** (no Chromium bundle)
- Windows installer ~2.4 MB (was ~86 MB Electron NSIS)
- App id `com.eddigest.desktop`; first launch migrates Electron userData (re-enter Token / API Key)
- Renderer kept; `renderer/tauri-api.js` replaces Electron preload

### Added
- Local axum HTTP API (MCP-compatible routes)
- GitHub Actions workflow for Win/Mac Tauri builds
- `docs/TAURI.md` build notes

## [0.6.0] — 2026-07-31

### Added
- Local rotating logs with secret redaction; diagnostic zip + feedback flow
- Quiet in-app updater hooks (feed URL optional; inactive until configured)
- Production hardening: Electron fuses, asar integrity, DevTools locked when packaged
- Release archive stamping (`scripts/stamp-release.js` → `RELEASE.json` + `release/INDEX.md`)

### Changed
- UI: sidebar tool tray (更新 / 反馈 / 设置 / API); feedback as one-click submit
- Keep `appId` `com.eddigest.app` so Windows NSIS can overlay-install over 0.5.x

### Security
- Disable `ELECTRON_RUN_AS_NODE` / Node inspect env in packaged builds (fuses)
- `onlyLoadAppFromAsar` + embedded asar integrity validation
- Sandboxed renderer; contextIsolation; permission requests denied in production

## [0.5.2] — prior archive

See `release/0.5.2/`. Baseline install target for Windows cover-upgrade (Electron).
