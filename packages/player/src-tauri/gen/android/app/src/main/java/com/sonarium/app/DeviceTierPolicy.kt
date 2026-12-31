package com.sonarium.app

/**
 * Pure device tier heuristics shared by native code and JVM tests. Keeping the
 * decision here avoids each service guessing from a single flag: low-RAM,
 * old Android, old WebView, armv7 and <= 4 GB devices get smaller budgets and
 * less concurrent work.
 */
data class DeviceTier(
  val lowEnd: Boolean,
  val reasons: List<String>,
  val cacheBudgetBytes: Long,
  val widgetArtworkMaxPx: Int,
  val maxConcurrentPlugins: Int,
)

object DeviceTierPolicy {
  const val LOW_TIER_CACHE_BUDGET_BYTES = 32L * 1024L * 1024L
  const val LOW_TIER_WIDGET_ART_MAX_PX = 192
  const val STANDARD_WIDGET_ART_MAX_PX = 512
  const val LOW_TIER_MAX_PLUGINS = 1
  const val STANDARD_MAX_PLUGINS = 3
  const val LOW_TIER_TOTAL_RAM_MB = 4096L
  const val OLD_ANDROID_SDK = 29
  const val OLD_WEBVIEW_MAJOR = 80

  fun detect(
    sdkInt: Int,
    lowRamDevice: Boolean,
    totalRamMb: Long?,
    cores: Int?,
    is32BitAbi: Boolean,
    webViewMajor: Int?,
  ): DeviceTier {
    val reasons = ArrayList<String>()
    if (lowRamDevice) reasons.add("low-ram-device")
    if (sdkInt in 1 until OLD_ANDROID_SDK) reasons.add("old-android")
    if (is32BitAbi) reasons.add("abi-32")
    if (totalRamMb != null && totalRamMb > 0 && totalRamMb <= LOW_TIER_TOTAL_RAM_MB) {
      reasons.add("low-ram")
    }
    if (webViewMajor != null && webViewMajor in 1 until OLD_WEBVIEW_MAJOR) {
      reasons.add("old-webview")
    }
    val effectiveCores = cores ?: 0
    if (effectiveCores in 1..2) {
      reasons.add("few-cores")
    } else if (
      effectiveCores in 3..4 &&
      (totalRamMb == null || totalRamMb <= LOW_TIER_TOTAL_RAM_MB)
    ) {
      reasons.add("four-cores")
    }
    val lowEnd = reasons.isNotEmpty()
    return DeviceTier(
      lowEnd = lowEnd,
      reasons = reasons,
      cacheBudgetBytes = if (lowEnd) LOW_TIER_CACHE_BUDGET_BYTES else CacheBudget.DEFAULT_BUDGET_BYTES,
      widgetArtworkMaxPx = if (lowEnd) LOW_TIER_WIDGET_ART_MAX_PX else STANDARD_WIDGET_ART_MAX_PX,
      maxConcurrentPlugins = if (lowEnd) LOW_TIER_MAX_PLUGINS else STANDARD_MAX_PLUGINS,
    )
  }

  fun widgetArtworkMaxPx(lowRamDevice: Boolean): Int =
    if (lowRamDevice) LOW_TIER_WIDGET_ART_MAX_PX else STANDARD_WIDGET_ART_MAX_PX
}
