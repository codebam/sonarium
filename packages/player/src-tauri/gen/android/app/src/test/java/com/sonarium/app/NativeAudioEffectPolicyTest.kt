package com.sonarium.app

import android.media.AudioDeviceInfo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeAudioEffectPolicyTest {
  @Test
  fun systemEffectsStayOnLocalAndUsbRoutes() {
    assertTrue(
      NativeAudioEffectPolicy.allowsSystemEffects(
        AudioDeviceInfo.TYPE_BUILTIN_SPEAKER,
        bluetoothActive = false,
      ),
    )
    assertTrue(
      NativeAudioEffectPolicy.allowsSystemEffects(
        AudioDeviceInfo.TYPE_USB_HEADSET,
        bluetoothActive = true,
      ),
    )
    assertFalse(
      NativeAudioEffectPolicy.allowsSystemEffects(
        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
        bluetoothActive = true,
      ),
    )
    assertFalse(
      NativeAudioEffectPolicy.allowsSystemEffects(
        AudioDeviceInfo.TYPE_BLE_HEADSET,
        bluetoothActive = true,
      ),
    )
    assertFalse(
      NativeAudioEffectPolicy.allowsSystemEffects(
        AudioDeviceInfo.TYPE_HDMI,
        bluetoothActive = false,
      ),
    )
    assertFalse(
      NativeAudioEffectPolicy.allowsSystemEffects(
        null,
        bluetoothActive = true,
      ),
    )
  }

  @Test
  fun neutralDspDoesNotRequestEffects() {
    val flat = floatArrayOf(0f, 0f, 0f, 0f, 0f)
    assertFalse(NativeAudioEffectPolicy.shouldApplyEq(flat, false, true))
    assertFalse(NativeAudioEffectPolicy.shouldApplyBass(0f, false, true))
    assertFalse(NativeAudioEffectPolicy.shouldApplyLoudness(0f, false, true))
    assertFalse(NativeAudioEffectPolicy.shouldAttachLimiter(false, false, true))
    assertTrue(NativeAudioEffectPolicy.shouldApplyEq(floatArrayOf(0f, 2f, 0f, 0f, 0f), false, true))
  }

  @Test
  fun routeAndBitPerfectGateBlocksEffects() {
    val bass = floatArrayOf(0f, 0f, 0f, 0f, 0f)
    assertFalse(NativeAudioEffectPolicy.shouldApplyEq(floatArrayOf(3f), false, false))
    assertFalse(NativeAudioEffectPolicy.shouldApplyBass(3f, true, true))
    assertFalse(NativeAudioEffectPolicy.shouldApplyLoudness(3f, false, false))
    assertFalse(NativeAudioEffectPolicy.shouldAttachLimiter(true, true, true))
    assertFalse(NativeAudioEffectPolicy.shouldAttachLimiter(true, false, false))
    assertTrue(NativeAudioEffectPolicy.shouldAttachLimiter(true, false, true))
    assertFalse(NativeAudioEffectPolicy.shouldApplyBass(0f, false, true))
    assertEquals(0, NativeAudioEffectPolicy.clampBassStrength(-5f).toInt())
  }

  @Test
  fun clampsEffectParametersToSafeRanges() {
    assertEquals(500, NativeAudioEffectPolicy.clampBassStrength(6f).toInt())
    assertEquals(1200, NativeAudioEffectPolicy.clampLoudnessGain(99f))
    assertEquals(-1200, NativeAudioEffectPolicy.clampBandLevelDb(-99f).toInt())
    assertEquals(1200, NativeAudioEffectPolicy.clampBandLevelDb(99f).toInt())
  }
}
