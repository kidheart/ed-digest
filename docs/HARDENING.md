# Packaging & anti-tamper notes

Electron apps are JavaScript-on-disk. There is no unbreakable “shell.”
What we ship is **defense in depth** against casual unpacking and debugger tricks.

## Build-time (electron-builder fuses)

| Fuse | Setting | Why |
|------|---------|-----|
| `runAsNode` | off | Blocks `ELECTRON_RUN_AS_NODE` hijack |
| `enableNodeOptionsEnvironmentVariable` | off | Blocks `NODE_OPTIONS` injection |
| `enableNodeCliInspectArguments` | off | Blocks `--inspect` attach |
| `enableEmbeddedAsarIntegrityValidation` | on | Detects patched `app.asar` |
| `onlyLoadAppFromAsar` | on | Ignores loose `app/` replacement trees |
| `enableCookieEncryption` | on | OS-backed cookie store encryption |
| `grantFileProtocolExtraPrivileges` | on | Required — UI loads via `file://` |

## Runtime (`src/hardening.js`)

- Refuse start if packaged but `app.asar` is missing
- Disable DevTools + F12 / Ctrl+Shift+I in packaged windows
- Deny session permission prompts in production

## Upgrade compatibility (Windows)

- Same `appId`: `com.eddigest.app`
- Same product name: `Ed Digest`
- NSIS `deleteAppDataOnUninstall: false` — user data kept on cover install over 0.5.2

## Honest limits

- Determined reverse engineers can still unpack / patch binaries.
- Code signing certificates (Authenticode / Apple Developer) are the next real step for trust, not “crack resistance.”
- Do not claim DRM or military-grade protection in marketing copy.
