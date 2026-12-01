# Ed Digest Mobile

Expo / React Native client for Android and iOS.

The mobile client never receives or stores an Ed token or model-provider API
key. It stores only an Ed Digest access token through `expo-secure-store`,
which maps to Android Keystore and iOS Keychain.

```bash
npm install
npm start
```

For development on the same LAN, explicitly enable LAN preview in the desktop
wizard and use one of the addresses shown under `API / MCP`. LAN HTTP is a
development-only path. Production distribution must use an authenticated HTTPS
sync service.

Native builds:

```bash
npm run android
npm run ios
```

iOS native builds require macOS/Xcode. Android requires the Android SDK.
