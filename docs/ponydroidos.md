# PonyDroidOS R and Kyocera GRATINA KYF42

Sonarium supports the Kyocera GRATINA KYF42 flip phone running PonyDroidOS R
(crDroid / Android 11), including its keypad-only interface, 480x854 main
screen (~320dp wide at hdpi, 64-bit system with 32-bit app support), low-RAM
Go configuration, and Outer Lab subdisplay metadata.

Kernel context: PonyDroidOS uses the `ponydroidos` branch of
`jecka22lr/android_kernel_kyocera_kyf42` (arm64 port of Kyocera's 4.9.227
source, built beside the device tree). The app does not need a specific kernel
beyond what PonyDroidOS R itself ships.

No hardware testing is claimed here. The implementation is built from the
PonyDroidOS device tree, keylayout files, Outer Lab source, and the existing
Sonarium Android bridge.

## Install

Install the universal APK from the Sonarium releases page. Every release from
beta.10 onward contains both `arm64-v8a` and `armeabi-v7a` in one APK, so the
same file works on KYF42 and normal Android phones.

```sh
adb install -r Sonarium-<version>-universal-release.apk
```

Alternatively copy the APK to the phone's microSD card or internal storage and
open it from PonyDroidOS Files. Allow installation from the file manager when
prompted. No Google services are required.

## Keypad controls

| Key | Action in Sonarium |
| --- | --- |
| D-pad up / down / left / right | Move focus spatially between visible controls, including scrolling to off-screen rows |
| Center / Enter | Activate the focused button, link, tab, checkbox, or row |
| DEL / Clear | Delete text while editing; on an empty field blur it, then act as Back |
| BACK | System back: close the topmost sheet or dialog, leave a screen, or move to the previous route |
| 0-9 | Focus the search box from any normal screen and seed the query with that digit; later digits go through the active T9/IME while the field is focused |
| STAR / POUND | Typing while the search box is focused; not intercepted elsewhere |
| F1-F4 | Pass through to the WebView (currently unbound; can be remapped in PonyDroidOS Tweaks) |
| Side key (F12) | Unbound; assignable in PonyDroidOS Tweaks |
| CALL / ENDCALL | Left to the system phone app |
| Headset / media keys | Play/pause, next, previous, volume up/down/mute |

Focus uses a hard 2px foreground outline on every focused control. Touch
controls stay active for Pony Pointer and normal touchscreen phones.

## Adaptive behavior

On startup the frontend reads the user agent, the native manufacturer/low-RAM
flags, and an optional model value from the Android bridge. The pure helper is
`packages/player/src/utils/deviceProfile.ts`.

When the device is a KYF42 or reports low RAM:

- `html[data-kyf42]`, `html[data-keypad]`, `html[data-low-ram]`, and
  `html[data-compact]` are set.
- Performance mode is auto-enabled once, like other low-RAM devices, and can
  still be turned off in settings.
- The 320dp layout tightens top bar spacing, fits two grid cards per row, and
  keeps 44px touch targets.
- Backdrop blur is disabled on KYF42/low-RAM and performance mode already
  removes shadows, gradients, and non-essential animation.

## Outer screen (Outer Lab)

PonyDroidOS Outer Lab reads a playing MediaSession and shows title, artist,
album, album artist, duration, playback state, and the session extras:

- `lyrics.lrc`
- `lyrics.plain`
- `lyrics.offset_ms`

Sonarium already publishes the lyric extras and the legacy 12-argument
MediaSession metadata. The frontend now also computes accurate `albumArtist`
(album artists, falling back to track artists) and a `durationMs` with a track
duration fallback, and calls the optional bridge method
`updateMediaSessionWithAlbumArtist` when native provides it. Until the native
service patch below lands, Outer Lab still gets title/artist/album/playback
state and lyrics from Sonarium, but album artist and metadata duration may be
empty/0.

## Native integration checklist

The frontend changes are complete and backward compatible. These native files
are owned separately and still need the matching integration:

1. `app/src/main/java/com/sonarium/app/SonariumMediaService.kt`
   - Add `albumArtist: String = ""` to `NowPlaying`.
   - In `mediaMetadataFrom()`, call `.setAlbumArtist(state.albumArtist)` and
     `.setDurationMs(state.durationMs)`.
   - Preserve `albumArtist` and duration in `applyNativeItemMetadata()` and
     `nowPlayingFromPlayer()`.
   - Keep `setSessionExtras()` writing `lyrics.lrc`, `lyrics.plain`,
     `lyrics.offset_ms` (already implemented).
2. `app/src/foss/java/com/sonarium/app/SonariumAndroidBridge.kt` and
   `app/src/github/java/com/sonarium/app/SonariumAndroidBridge.kt`
   - Add `@JavascriptInterface fun updateMediaSessionWithAlbumArtist(title,
     artist, album, albumArtist, artworkUrl, isPlaying, positionMs, durationMs,
     hasPrevious, hasNext, lyricsLrc, lyricsPlain, lyricsOffsetMs)` and pass
     all fields into `SonariumMediaService.update(...)`.
   - Add `@JavascriptInterface fun getDeviceModel(): String = Build.MODEL ?: ""`
     (the frontend already reads it optionally; the user agent is the
     fallback).
3. `PonyDroidSupport.kt` is a standalone pure helper in
   `app/src/main/java/com/sonarium/app/PonyDroidSupport.kt` for device
   detection, Linux/Android key classification, and JS key names. `MainActivity`
   can use `isKyf42(Build.MANUFACTURER, Build.MODEL, Build.DEVICE,
   Build.PRODUCT)` and `actionForKeyCode()` in `onKeyDown` if it needs to route
   keys the WebView does not map itself. Existing media key handling in
   `MainActivity.onKeyDown` already works with the WebView handler.
4. `AndroidManifest.xml`
   - Add `<uses-feature android:name="android.hardware.touchscreen"
     android:required="false" />` so no-touch device filters accept the app.
   - No new permissions are required for keypad or Outer Lab support.

## Known limits

- The KYF42 has no touchscreen. Text entry depends on PonyDroidOS's
  EquestrianT9/IME or Pony Pointer.
- Without Pony Pointer, controls that only react to pointer drag gestures (for
  example swipe-to-skip on the mini player) are not reachable; the transport
  buttons and keypad media keys cover playback.
- The outer screen is driven by PonyDroidOS Outer Lab's MediaSession listener;
  Sonarium does not draw to the subdisplay directly.
- Heavy DSP/plugin/network features still cost memory on a 1 GB device. Use
  performance mode and offline files for the smoothest experience.
- No physical KYF42 was used for this implementation.

## Device testing checklist

```sh
adb devices
adb install -r Sonarium-<version>-universal-release.apk
adb logcat -s SonariumMediaService SonariumBridge chromium
```

On the phone, verify:

1. Cold start on 480x854, no horizontal scrolling, two-column dashboard cards.
2. D-pad moves focus through top bar, dashboard, bottom navigation, playlist and
   album lists; Enter activates; Back closes sheets and dialogs.
3. DEL clears text and blurs an empty search field; digits focus search.
4. Play a track with synced lyrics, close the lid, and check Outer Lab now
   playing and lyrics after the native metadata patch.
5. Switch to a normal touchscreen Android phone and confirm touch, layout, and
   MediaSession behavior are unchanged.
