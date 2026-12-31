package com.sonarium.app

import android.app.Application
import android.content.ComponentCallbacks2
import com.sonarium.app.monochrome.MonochromeService
import com.sonarium.app.youtube.YoutubeService

class SonariumApplication : Application() {
  override fun onCreate() {
    super.onCreate()
    SonariumDiagnostics.onAppCreate(this)
  }

  override fun onTrimMemory(level: Int) {
    super.onTrimMemory(level)
    // Activity.onTrimMemory stops once the activity is gone while the media
    // service can keep the process alive; release the rebuildable caches here
    // too so background playback does not pin them.
    if (level < ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) return
    YoutubeService.clearCaches()
    MonochromeService.clearCaches()
    SonariumWidgetProvider.clearArtworkCache()
    SonariumCacheManager.trimIfNeeded(this, null, "app-trim-$level")
  }
}
