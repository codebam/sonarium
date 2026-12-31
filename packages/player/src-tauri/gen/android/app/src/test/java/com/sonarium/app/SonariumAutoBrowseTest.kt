package com.sonarium.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SonariumAutoBrowseTest {
  private val items = listOf(
    AutoBrowseItem(id = "a", title = "Alpha", artist = "One", album = "First"),
    AutoBrowseItem(id = "b", title = "Beta", artist = "Two", album = "Second"),
    AutoBrowseItem(id = "c", title = "Gamma", artist = "One", album = "Third"),
  )

  @Test
  fun mediaIdsRoundTrip() {
    val mediaId = SonariumAutoBrowse.itemMediaId("b")
    assertEquals("b", SonariumAutoBrowse.itemIdFromMediaId(mediaId))
    assertNull(SonariumAutoBrowse.itemIdFromMediaId("other"))
    assertNull(SonariumAutoBrowse.itemIdFromMediaId(null))
  }

  @Test
  fun pagesAndSearchesQueue() {
    assertEquals(listOf("a", "b"), SonariumAutoBrowse.page(items, 0, 2).map { it.id })
    assertEquals(listOf("c"), SonariumAutoBrowse.page(items, 1, 2).map { it.id })
    assertEquals(emptyList<AutoBrowseItem>(), SonariumAutoBrowse.page(items, 5, 2))
    assertEquals(emptyList<AutoBrowseItem>(), SonariumAutoBrowse.page(items, Int.MAX_VALUE, 2))
    assertEquals(listOf("a", "c"), SonariumAutoBrowse.search(items, "one").map { it.id })
    assertEquals(listOf("b"), SonariumAutoBrowse.search(items, "second").map { it.id })
    assertEquals(items, SonariumAutoBrowse.search(items, "  "))
  }

  @Test
  fun findsStartIndexAmongPlayableItems() {
    val urls = listOf(null, "http://127.0.0.1:9100/stream/b", "http://127.0.0.1:9100/stream/c")
    assertEquals(0, SonariumAutoBrowse.startIndexFor(urls, "b", items))
    assertEquals(1, SonariumAutoBrowse.startIndexFor(urls, "c", items))
  }
}
