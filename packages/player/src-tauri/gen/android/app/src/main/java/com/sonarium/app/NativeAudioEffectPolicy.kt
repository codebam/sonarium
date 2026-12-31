package com.sonarium.app

import android.media.AudioDeviceInfo

/**
 * Pure routing decisions for Sonarium's native AudioEffect chain. Android
 * AudioEffects process the whole audio session, and on Bluetooth/LE/HDMI
 * routes they can interfere with the earbud/car DSP, codec negotiation or
 * cause clicks when a session is rebuilt. Keep system effects on local and
 * wired outputs; Bluetooth and other remote routes stay untouched.
 */
object NativeAudioEffectPolicy {
  const val EQ_ACTIVE_THRESHOLD_DB = 0.1f
  const val BOOST_ACTIVE_THRESHOLD_DB = 0.01f

  fun allowsSystemEffects(routeType: Int?, bluetoothActive: Boolean): Boolean = when (routeType) {
    AudioDeviceInfo.TYPE_BUILTIN_SPEAKER,
    AudioDeviceInfo.TYPE_BUILTIN_EARPIECE,
    AudioDeviceInfo.TYPE_WIRED_HEADSET,
    AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
    AudioDeviceInfo.TYPE_USB_DEVICE,
    AudioDeviceInfo.TYPE_USB_HEADSET,
    AudioDeviceInfo.TYPE_USB_ACCESSORY,
    -> true
    null -> !bluetoothActive
    else -> false
  }

  fun hasActiveEq(bands: FloatArray): Boolean = bands.any { kotlin.math.abs(it) > EQ_ACTIVE_THRESHOLD_DB }

  fun hasActiveBass(bassDb: Float): Boolean = bassDb.isFinite() && bassDb > BOOST_ACTIVE_THRESHOLD_DB

  fun hasActiveLoudness(loudnessDb: Float): Boolean =
    loudnessDb.isFinite() && loudnessDb > BOOST_ACTIVE_THRESHOLD_DB

  fun shouldAttachLimiter(
    enabled: Boolean,
    bitPerfect: Boolean,
    routeAllowed: Boolean,
  ): Boolean = enabled && !bitPerfect && routeAllowed

  fun shouldApplyEq(bands: FloatArray, bitPerfect: Boolean, routeAllowed: Boolean): Boolean =
    !bitPerfect && routeAllowed && hasActiveEq(bands)

  fun shouldApplyBass(bassDb: Float, bitPerfect: Boolean, routeAllowed: Boolean): Boolean =
    !bitPerfect && routeAllowed && hasActiveBass(bassDb)

  fun shouldApplyLoudness(loudnessDb: Float, bitPerfect: Boolean, routeAllowed: Boolean): Boolean =
    !bitPerfect && routeAllowed && hasActiveLoudness(loudnessDb)

  fun clampBassStrength(bassDb: Float): Short =
    ((if (bassDb.isFinite()) bassDb else 0f) / 12f * 1000f).toInt().coerceIn(0, 1000).toShort()

  fun clampLoudnessGain(loudnessDb: Float): Int =
    ((if (loudnessDb.isFinite()) loudnessDb else 0f) * 100f).toInt().coerceIn(0, 1200)

  fun clampBandLevelDb(db: Float): Short =
    ((if (db.isFinite()) db else 0f).coerceIn(-12f, 12f) * 100f).toInt().toShort()
}
