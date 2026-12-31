# release 1.0.10 checklist

## version and changelog

- [x] `tauri.conf.json`, `package.json` and `tauri.properties` are `1.0.10` / `1000100`.
- [x] `CHANGELOG.md` and `sonarium-changelog.json` cover 1.0.10.
- [x] `docs/release-1.0.10-notes.md` and fastlane `1000100.txt` added.
- [x] `node scripts/check-changelog.mjs` passed.

## verification gates

- [x] Discord host tested on S26 with official Discord 359.24: get_status
      returns available/installed, set_activity returns ok and status reports
      connected.
- [x] Android debug build compiled and installed on S26.
- [x] placeholder snapshot/lint/type-check checks passed.
- [ ] tag workflow pending.
- [ ] published assets verified, budget appended and website refreshed.
