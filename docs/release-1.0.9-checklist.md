# release 1.0.9 checklist

## version and changelog

- [x] `packages/player/src-tauri/tauri.conf.json` `version` is `1.0.9` and
      `bundle.android.versionCode` is `1000090`.
- [x] `packages/player/package.json` `version` is `1.0.9`.
- [x] `packages/player/src-tauri/gen/android/app/tauri.properties` has
      `versionName=1.0.9` and `versionCode=1000090`.
- [x] `CHANGELOG.md` and `packages/player/sonarium-changelog.json` cover 1.0.9;
      `node scripts/check-changelog.mjs` passed.
- [x] `docs/release-1.0.9-notes.md` added.
- [x] `fastlane/metadata/android/en-US/changelogs/1000090.txt` added.
- [ ] F-Droid 1.0.9 recipe entry not updated in this release pass (separate
      signing lineage; 1.0.8 metadata updated earlier).

## verification gates

- [x] On-device route audit on debug build: 11/11 passed.
- [x] On-device provider/plugin audit on debug build: 12/12 passed.
- [x] On-device light suite: 35 passed, 0 failed.
- [x] On-device heavy suite: 73 passed, 0 failed, 1 skipped (screen-off PIN
      safety).
- [x] Android debug build compiled and installed on Nord `3b9e5721`.
- [x] Kotlin unit test task `:app:testUniversalGithubDebugUnitTest` passed.
- [x] `node scripts/check-changelog.mjs` passed.
- [ ] tag workflow `release-android.yml` pending.
- [ ] published assets verified and budget appended.
- [ ] website refreshed to 1.0.9.

## release completed

- [ ] final release commit reviewed, clean and pushed on `dev` and merged to
      `master`.
- [ ] annotated tag `v1.0.9` pushed to GitHub and GitCafe.
- [ ] GitHub release `v1.0.9` published with APK, checksum and manifest;
      GitCafe release, HoloMarket and Komi refresh checked.
- [ ] published assets verified and `scripts/apk-budget.json` appended.
- [ ] website `sonarium-site` refreshed to 1.0.9.
- [ ] post-release checklist and budget bookkeeping committed to `dev`.
