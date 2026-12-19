package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ProgressReportingTest {
    private fun digest(
        id: String,
        text: String,
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = "",
            provenance = Provenance(SourceType.NOTE, "Note/$id.note", null, "x"),
            createdAt = 0,
            modifiedAt = 0,
            hasHandwriting = false,
        )

    private val twoThemes =
        listOf(
            digest("1", "deep work focus concentration"),
            digest("2", "deep work focus attention"),
            digest("3", "deep work focus discipline"),
            digest("4", "gardening tomatoes soil spring"),
            digest("5", "gardening tomatoes soil summer"),
            digest("6", "gardening tomatoes soil autumn"),
        )

    private fun collect(): Pair<MutableList<Progress>, ProgressListener> {
        val updates = mutableListOf<Progress>()
        return updates to ProgressListener { updates.add(it) }
    }

    @Test
    fun clustererReportsClusteringThenLabellingReachingEachTotal() {
        val (updates, listener) = collect()

        DigestClusterer(twoThemes, DigestSimilarity(twoThemes), progress = listener).cluster()

        val clustering = updates.filter { it.phase == ProgressPhase.CLUSTERING }
        val labelling = updates.filter { it.phase == ProgressPhase.LABELING }
        assertTrue("expected clustering updates", clustering.isNotEmpty())
        assertTrue("expected labelling updates", labelling.isNotEmpty())
        // Clustering reaches its total (one per digest) and comes before labelling.
        assertEquals(twoThemes.size, clustering.last().done)
        assertEquals(twoThemes.size, clustering.last().total)
        val lastClusteringAt = updates.indexOfLast { it.phase == ProgressPhase.CLUSTERING }
        val firstLabellingAt = updates.indexOfFirst { it.phase == ProgressPhase.LABELING }
        assertTrue("labelling follows clustering", firstLabellingAt > lastClusteringAt)
        // Labelling reaches its total (one per theme), which equals the theme count.
        assertEquals(2, labelling.last().total)
        assertEquals(2, labelling.last().done)
    }

    @Test
    fun progressDoneNeverExceedsTotalAndRisesWithinEachPhase() {
        val (updates, listener) = collect()

        DigestClusterer(twoThemes, DigestSimilarity(twoThemes), progress = listener).cluster()

        for (phase in listOf(ProgressPhase.CLUSTERING, ProgressPhase.LABELING)) {
            val dones = updates.filter { it.phase == phase }.map { it.done }
            assertEquals("monotonic $phase", dones.sorted(), dones)
            assertTrue("$phase done <= total", updates.filter { it.phase == phase }.all { it.done <= it.total })
        }
    }

    @Test
    fun throttlesUpdatesOverALargeCollection() {
        val topics = listOf("embedding vector cosine", "stoic virtue reason", "garden soil compost", "budget savings risk")
        val many = (0 until 120).map { digest("d$it", "${topics[it % topics.size]} note $it") }
        val (updates, listener) = collect()

        DigestClusterer(many, DigestSimilarity(many), progress = listener).cluster()

        val clustering = updates.filter { it.phase == ProgressPhase.CLUSTERING }
        // 120 digests send far fewer than 120 updates (throttled), but still reach the end.
        assertTrue("throttled below one-per-digest", clustering.size < many.size)
        assertTrue("at least a few updates", clustering.size >= 2)
        assertEquals(many.size, clustering.last().done)
    }

    @Test
    fun engineEmitsReadingOnARealLoadThenClusteringWhenThemesBuild() {
        val engine = DigestEngine()
        val (updates, listener) = collect()
        engine.setProgressListener(listener)

        engine.load(twoThemes)
        assertEquals(ProgressPhase.READING, updates.first().phase)
        assertEquals(0, updates.first().total)

        engine.themeViews()
        assertTrue(updates.any { it.phase == ProgressPhase.CLUSTERING })
        assertTrue(updates.any { it.phase == ProgressPhase.LABELING })
    }

    @Test
    fun engineReportsNoProgressWhenReloadingTheSameDigests() {
        val engine = DigestEngine()
        engine.load(twoThemes)
        val (updates, listener) = collect()
        engine.setProgressListener(listener)

        engine.load(twoThemes)

        assertTrue("an unchanged reload is skipped, so it reports nothing", updates.isEmpty())
    }

    @Test
    fun clearingTheListenerStopsUpdates() {
        val engine = DigestEngine()
        val (updates, listener) = collect()
        engine.setProgressListener(listener)
        engine.load(twoThemes)
        engine.setProgressListener(null)
        updates.clear()

        engine.load(listOf(digest("9", "a brand new different passage entirely")))
        engine.themeViews()

        assertTrue("no updates after the listener is cleared", updates.isEmpty())
    }
}
