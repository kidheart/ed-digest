# Tauri migration notes

Ed Digest desktop engine is migrating from Electron to **Tauri 2 + Rust**.

## Run (dev)

```bash
# Requires Rust stable + WebView2 (Windows) / WebKit (macOS)
npm install
npm run tauri:dev
```

## Build installers

```bash
npm run tauri:build
# Windows NSIS: src-tauri/target/release/bundle/nsis/
# macOS DMG:    src-tauri/target/release/bundle/dmg/   (must build on macOS or CI)
```

## Data migration

On first launch, Tauri reads Electron userData (`%APPDATA%/Ed Digest`) and copies
settings/courses/state/attention/digests. Encrypted Electron `safeStorage` secrets
cannot be decrypted — re-enter Ed Token and AI API Key once.

App identifier: `com.eddigest.desktop` (separate from Electron `com.eddigest.app`).

## Status

- Phase 0–2: core store, Ed client, AI summarizer, digest, scheduler, UI bridge
- Phase 3: local HTTP API (axum), diagnostics zip, updater stub, GitHub Actions
- Electron tree (`main.js`, `src/*.js`) remains for reference until cutover is complete
