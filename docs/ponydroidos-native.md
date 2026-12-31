# PonyDroidOS / Kyocera GRATINA KYF42 native notes

Native Android support target: PonyDroidOS R on Kyocera GRATINA KYF42
(Android 11 / API 30, 480x854 keypad flip phone, no touchscreen, 1 GB RAM,
outer 240x240 PonyOuterLab NowPlaying panel).

## MediaSession and outer screen

- SonariumMediaService publishes title, artist, album, albumArtist, duration,
  artwork URI and playback state through the media3 session.
- Session extras always carry `lyrics.lrc`, `lyrics.plain` and
  `lyrics.offset_ms` (empty strings and zero offset when absent), matching
  `PonyOuterLab NowPlaying`.
- Playback state position is extrapolated from the mirror state with the
  active playback speed; paused playback keeps the last track metadata so the
  outer panel keeps showing it.
- Session/notification use framework MediaSession and media3 session; no
  Google Play services are required. POST_NOTIFICATIONS is only requested on
  Android 13+.

## Keypad and manifest

- `android.hardware.touchscreen` is declared not required.
- MainActivity forwards D-pad/enter/digits/volume to the focused WebView so
  KeypadNavigation and text inputs receive them.
- CLEAR is translated to DEL (Backspace): edits text fields and triggers
  back/blur outside inputs. Media keys use the native transport bridge.
- F1-F4, F12, CALL and ENDCALL are forwarded to the WebView as keydown events.
- Launcher activity also accepts MUSIC_PLAYER and APP_MUSIC intents.
- Low-RAM artwork decode is capped (384px on low-RAM devices), and API 31+
  calls remain version guarded for API 30.

## Verification on device

1. Install debug APK on KYF42, grant notification listener access to
   PonyOuterLab, start playback, check outer screen shows title/artist/album
   artist/duration, and lyrics appear on the lyrics mode.
2. Pause playback and confirm the outer screen keeps the last track and shows
   paused state.
3. With screen locked, play through 10+ minutes and skip next/previous; verify
   no service kill and metadata updates on auto-advance.
4. Exercise D-pad directions, center activation, numeric input in search,
   CLEAR in a text field, CLEAR on a list (back/blur), media keys and volume.
5. Check Android 11 notification shade media controls and headset buttons.
