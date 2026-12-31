package com.sonarium.app

/**
 * Pure browse/search model for Android Auto and car head units. The media
 * service maps these entries to Media3 MediaItems and uses the same queue
 * snapshot that the WebView pushes for Sonarium's native playback path.
 */
data class AutoBrowseItem(
  val id: String,
  val title: String = "",
  val artist: String = "",
  val album: String = "",
  val albumArtist: String = "",
  val artworkUrl: String = "",
  val url: String? = null,
)

object SonariumAutoBrowse {
  const val ROOT_ID = "sonarium.root"
  const val ROOT_TITLE = "Sonarium"
  const val QUEUE_ID = "sonarium.queue"
  const val QUEUE_TITLE = "Queue"
  private const val ITEM_PREFIX = "sonarium.item:"
  const val DEFAULT_PAGE_SIZE = 50
  const val MAX_PAGE_SIZE = 200

  fun itemMediaId(id: String): String = "$ITEM_PREFIX$id"

  fun itemIdFromMediaId(mediaId: String?): String? {
    if (mediaId == null || !mediaId.startsWith(ITEM_PREFIX)) return null
    return mediaId.removePrefix(ITEM_PREFIX).takeIf { it.isNotBlank() }
  }

  fun page(
    items: List<AutoBrowseItem>,
    page: Int,
    pageSize: Int,
  ): List<AutoBrowseItem> {
    if (items.isEmpty()) return emptyList()
    val size = when {
      pageSize <= 0 -> DEFAULT_PAGE_SIZE
      pageSize > MAX_PAGE_SIZE -> MAX_PAGE_SIZE
      else -> pageSize
    }
    val startLong = page.coerceAtLeast(0).toLong() * size
    if (startLong >= items.size) return emptyList()
    val start = startLong.toInt()
    return items.subList(start, minOf(items.size, start + size))
  }

  fun search(
    items: List<AutoBrowseItem>,
    query: String,
    page: Int = 0,
    pageSize: Int = DEFAULT_PAGE_SIZE,
  ): List<AutoBrowseItem> {
    val needle = query.trim().lowercase()
    if (needle.isEmpty()) return page(items, page, pageSize)
    val matches = items.filter { item ->
      item.title.lowercase().contains(needle) ||
        item.artist.lowercase().contains(needle) ||
        item.album.lowercase().contains(needle) ||
        item.albumArtist.lowercase().contains(needle)
    }
    return page(matches, page, pageSize)
  }

  fun indexOfId(items: List<AutoBrowseItem>, itemId: String): Int =
    items.indexOfFirst { it.id == itemId }

  fun startIndexFor(urls: List<String?>, selectedId: String, items: List<AutoBrowseItem>): Int {
    val index = indexOfId(items, selectedId)
    if (index < 0) return 0
    var playable = 0
    for (i in 0 until index) {
      if (!urls.getOrNull(i).isNullOrBlank()) playable += 1
    }
    return playable
  }
}
