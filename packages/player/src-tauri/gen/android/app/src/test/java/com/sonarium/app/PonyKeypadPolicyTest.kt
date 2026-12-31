package com.sonarium.app

import android.view.KeyEvent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PonyKeypadPolicyTest {
  @Test
  fun mapsMediaKeysToTransportActions() {
    assertEquals("play", PonyKeypadPolicy.mediaAction(KeyEvent.KEYCODE_MEDIA_PLAY))
    assertEquals("pause", PonyKeypadPolicy.mediaAction(KeyEvent.KEYCODE_MEDIA_PAUSE))
    assertEquals("toggle", PonyKeypadPolicy.mediaAction(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE))
    assertEquals("next", PonyKeypadPolicy.mediaAction(KeyEvent.KEYCODE_MEDIA_NEXT))
    assertEquals("previous", PonyKeypadPolicy.mediaAction(KeyEvent.KEYCODE_MEDIA_PREVIOUS))
    assertEquals(null, PonyKeypadPolicy.mediaAction(KeyEvent.KEYCODE_DPAD_CENTER))
  }

  @Test
  fun keepsTextAndDpadKeysForWebView() {
    assertTrue(PonyKeypadPolicy.isWebViewNativeKey(KeyEvent.KEYCODE_DPAD_UP))
    assertTrue(PonyKeypadPolicy.isWebViewNativeKey(KeyEvent.KEYCODE_ENTER))
    assertTrue(PonyKeypadPolicy.isWebViewNativeKey(KeyEvent.KEYCODE_DEL))
    assertTrue(PonyKeypadPolicy.isClearKey(KeyEvent.KEYCODE_CLEAR))
    assertTrue(PonyKeypadPolicy.isVolumeKey(KeyEvent.KEYCODE_VOLUME_UP))
  }

  @Test
  fun forwardsUnsupportedHardwareKeysToWebView() {
    assertEquals("F1", PonyKeypadPolicy.webKeyName(KeyEvent.KEYCODE_F1))
    assertEquals("F12", PonyKeypadPolicy.webKeyName(KeyEvent.KEYCODE_F12))
    assertEquals("Call", PonyKeypadPolicy.webKeyName(KeyEvent.KEYCODE_CALL))
    assertEquals("EndCall", PonyKeypadPolicy.webKeyName(KeyEvent.KEYCODE_ENDCALL))
  }
}
