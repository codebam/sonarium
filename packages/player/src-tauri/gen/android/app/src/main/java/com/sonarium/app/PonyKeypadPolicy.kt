package com.sonarium.app

import android.view.KeyEvent

/**
 * Hardware key mapping for keypad phones (PonyDroidOS on Kyocera GRATINA
 * KYF42 and similar). Media keys go straight to the native transport, while
 * text-entry keys stay with the WebView. Keys Chromium does not translate to
 * DOM key events are forwarded as named WebView keys.
 */
object PonyKeypadPolicy {
  fun mediaAction(keyCode: Int): String? = when (keyCode) {
    KeyEvent.KEYCODE_MEDIA_PLAY -> "play"
    KeyEvent.KEYCODE_MEDIA_PAUSE -> "pause"
    KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE,
    KeyEvent.KEYCODE_HEADSETHOOK,
    -> "toggle"
    KeyEvent.KEYCODE_MEDIA_NEXT -> "next"
    KeyEvent.KEYCODE_MEDIA_PREVIOUS -> "previous"
    KeyEvent.KEYCODE_MEDIA_STOP -> "pause"
    else -> null
  }

  fun isClearKey(keyCode: Int): Boolean = keyCode == KeyEvent.KEYCODE_CLEAR

  fun isVolumeKey(keyCode: Int): Boolean = when (keyCode) {
    KeyEvent.KEYCODE_VOLUME_UP,
    KeyEvent.KEYCODE_VOLUME_DOWN,
    KeyEvent.KEYCODE_VOLUME_MUTE,
    -> true
    else -> false
  }

  /** DOM key name for hardware keys WebView does not map by itself. */
  fun webKeyName(keyCode: Int): String? = when (keyCode) {
    KeyEvent.KEYCODE_F1 -> "F1"
    KeyEvent.KEYCODE_F2 -> "F2"
    KeyEvent.KEYCODE_F3 -> "F3"
    KeyEvent.KEYCODE_F4 -> "F4"
    KeyEvent.KEYCODE_F12 -> "F12"
    KeyEvent.KEYCODE_CALL -> "Call"
    KeyEvent.KEYCODE_ENDCALL -> "EndCall"
    else -> null
  }

  /** Keys the WebView needs for focus/text input; leave them to Chromium. */
  fun isWebViewNativeKey(keyCode: Int): Boolean = when (keyCode) {
    KeyEvent.KEYCODE_DPAD_UP,
    KeyEvent.KEYCODE_DPAD_DOWN,
    KeyEvent.KEYCODE_DPAD_LEFT,
    KeyEvent.KEYCODE_DPAD_RIGHT,
    KeyEvent.KEYCODE_DPAD_CENTER,
    KeyEvent.KEYCODE_ENTER,
    KeyEvent.KEYCODE_DEL,
    KeyEvent.KEYCODE_STAR,
    KeyEvent.KEYCODE_POUND,
    KeyEvent.KEYCODE_0,
    KeyEvent.KEYCODE_1,
    KeyEvent.KEYCODE_2,
    KeyEvent.KEYCODE_3,
    KeyEvent.KEYCODE_4,
    KeyEvent.KEYCODE_5,
    KeyEvent.KEYCODE_6,
    KeyEvent.KEYCODE_7,
    KeyEvent.KEYCODE_8,
    KeyEvent.KEYCODE_9,
    -> true
    else -> false
  }
}
