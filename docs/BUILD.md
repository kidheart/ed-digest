# Build & release archive

## Windows (this machine)

```bash
# Prefer short path if source path is very long:
# robocopy <repo> E:\ed-digest-build /E /XD node_modules mobile release …
cd E:\ed-digest-build   # or repo root
npm install
npm run dist:win
```

Output:

- `release/0.6.0/Ed Digest-0.6.0-win-x64.exe` — NSIS installer
- `release/0.6.0/RELEASE.json` — timestamp + SHA-256
- `release/INDEX.md` — version index

Cover-upgrade over **0.5.2**: same `appId` `com.eddigest.app`. Run the new installer and choose the existing install folder (or accept the previous path). User data is kept (`deleteAppDataOnUninstall: false`).

## macOS (must build on a Mac)

electron-builder cannot produce `.dmg` on Windows:

```text
Build for macOS is supported only on macOS
```

On a Mac with Xcode CLT:

```bash
npm install
npm run dist:mac
# → release/<version>/Ed Digest-<version>-mac-*.dmg
node scripts/stamp-release.js   # already chained by dist:mac
```

Optional: Apple Developer ID + notarization for Gatekeeper (not configured yet).

## Each release must leave an archive

1. Bump `version` in `package.json`
2. Update `CHANGELOG.md` with date
3. `npm run dist:win` / `dist:mac`
4. Confirm `release/<version>/RELEASE.json` and a new row in `release/INDEX.md`
