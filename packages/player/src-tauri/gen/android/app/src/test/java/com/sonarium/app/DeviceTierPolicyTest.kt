package com.sonarium.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DeviceTierPolicyTest {
  @Test
  fun modernPhoneStaysOnStandardTier() {
    val tier = DeviceTierPolicy.detect(
      sdkInt = 35,
      lowRamDevice = false,
      totalRamMb = 8192L,
      cores = 8,
      is32BitAbi = false,
      webViewMajor = 130,
    )
    assertFalse(tier.lowEnd)
    assertTrue(tier.reasons.isEmpty())
    assertEquals(CacheBudget.DEFAULT_BUDGET_BYTES, tier.cacheBudgetBytes)
    assertEquals(DeviceTierPolicy.STANDARD_WIDGET_ART_MAX_PX, tier.widgetArtworkMaxPx)
    assertEquals(DeviceTierPolicy.STANDARD_MAX_PLUGINS, tier.maxConcurrentPlugins)
  }

  @Test
  fun lowRamOldAndroidAndArmv7AreLowEnd() {
    val lowRam = DeviceTierPolicy.detect(
      sdkInt = 30,
      lowRamDevice = true,
      totalRamMb = 1024L,
      cores = 4,
      is32BitAbi = true,
      webViewMajor = 90,
    )
    assertTrue(lowRam.lowEnd)
    assertTrue(lowRam.reasons.containsAll(listOf("low-ram-device", "low-ram", "abi-32")))
    assertEquals(DeviceTierPolicy.LOW_TIER_CACHE_BUDGET_BYTES, lowRam.cacheBudgetBytes)
    assertEquals(DeviceTierPolicy.LOW_TIER_WIDGET_ART_MAX_PX, lowRam.widgetArtworkMaxPx)
    assertEquals(DeviceTierPolicy.LOW_TIER_MAX_PLUGINS, lowRam.maxConcurrentPlugins)

    val oldAndroid = DeviceTierPolicy.detect(
      sdkInt = 27,
      lowRamDevice = false,
      totalRamMb = 6144L,
      cores = 8,
      is32BitAbi = false,
      webViewMajor = 70,
    )
    assertTrue(oldAndroid.lowEnd)
    assertTrue(oldAndroid.reasons.contains("old-android"))
    assertTrue(oldAndroid.reasons.contains("old-webview"))
  }

  @Test
  fun fourCoresOnlyMatterWithoutEnoughRam() {
    val unknownRam = DeviceTierPolicy.detect(
      sdkInt = 31,
      lowRamDevice = false,
      totalRamMb = null,
      cores = 4,
      is32BitAbi = false,
      webViewMajor = 110,
    )
    assertTrue(unknownRam.lowEnd)
    assertTrue(unknownRam.reasons.contains("four-cores"))

    val enoughRam = DeviceTierPolicy.detect(
      sdkInt = 31,
      lowRamDevice = false,
      totalRamMb = 8192L,
      cores = 4,
      is32BitAbi = false,
      webViewMajor = 110,
    )
    assertFalse(enoughRam.lowEnd)
  }

  @Test
  fun widgetArtworkMaxPxShrinksOnLowRam() {
    assertEquals(
      DeviceTierPolicy.LOW_TIER_WIDGET_ART_MAX_PX,
      DeviceTierPolicy.widgetArtworkMaxPx(true),
    )
    assertEquals(
      DeviceTierPolicy.STANDARD_WIDGET_ART_MAX_PX,
      DeviceTierPolicy.widgetArtworkMaxPx(false),
    )
  }
}
