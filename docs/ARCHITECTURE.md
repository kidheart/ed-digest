# Product architecture

## Current 0.5 foundation

```text
Ed API ──> shared course/thread model ──> provider adapters
                        │                         │
                        ├── per-course digests ──┤
                        ├── attention state      │
                        ├── actions + knowledge  │
                        │                         │
                        ├── Electron client      │
                        ├── localhost REST API   │
                        └── stdio MCP server <───┘
```

Core rules:

1. A course must be explicitly selected. Ed's `active` status is displayed but
   never treated as proof that the student currently takes the course.
2. Digest records belong to exactly one course.
3. Interface language and digest language are independent settings.
4. Provider adapters use three protocols: OpenAI-compatible, Anthropic
   Messages, and Gemini generateContent.
5. Credentials remain outside the renderer and are encrypted with the
   operating system's secure storage before being written to disk.
6. External integrations use a versioned API or MCP; they do not read the
   internal JSON store directly.
7. Attention state is stored separately from credentials and generated
   digests, so read/bookmark/snooze/priority changes can synchronize without
   exposing Ed or model keys.
8. AI evidence quotes are accepted only when the exact text exists in the
   supplied thread record.
9. Incremental comparison persists line hashes and the prior one-line
   conclusion, not a second plaintext copy of the full forum thread.

## Android and iOS

`mobile/` contains an Expo / React Native client for Android and iOS. It uses
the same versioned Today, Actions, Knowledge, Attention, course and digest APIs,
and stores only its Ed Digest access token through SecureStore (Android
Keystore / iOS Keychain). It never receives an Ed token or provider API key.

The safe production target architecture is:

```text
Android / iOS client
        │ authenticated HTTPS
        ▼
Sync service + job queue
        │
        ├── encrypted user credentials / BYOK
        ├── scheduled Ed ingestion
        ├── provider adapters
        └── per-course digest API
```

Remaining production sequence:

1. Move the plain-JavaScript core under a shared TypeScript package with
   contract tests.
2. Add a small sync service with account authentication, encrypted secrets,
   deletion/export controls, rate limiting and audit logs.
3. Keep the current local API as a development and self-hosted target.
4. Point the existing mobile UI at the HTTPS sync service and add account
   authentication, push notifications, offline cache and store release builds.

This boundary keeps a future mobile app and external agents on the same
versioned course/digest contract without coupling them to Electron.
