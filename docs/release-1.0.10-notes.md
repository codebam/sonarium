# sonarium 1.0.10

Discord Rich Presence hotfix and missing-artwork placeholder theming.

## fixes

- Discord Rich Presence now shows in the official Discord Android client:
  the local Binder RPC service does not acknowledge SET_ACTIVITY frames, so
  the host treats a successful frame transaction as delivered instead of
  waiting 15 seconds for an acknowledgement that never arrives. Status,
  reconnect, rate limiting and ERROR handling stay intact.
- missing-artwork placeholder tiles use separate `--artwork-placeholder-bg`
  and `--artwork-placeholder-icon` tokens so themes can style tile background
  and note icon independently.

## android build

- version `1.0.10`, versionCode `1000100`
- one universal APK with `arm64-v8a` and `armeabi-v7a`
- `minSdk 27` (Android 8.1), `targetSdk 36`, `compileSdk 36`
- signed with the Sonarium release key
