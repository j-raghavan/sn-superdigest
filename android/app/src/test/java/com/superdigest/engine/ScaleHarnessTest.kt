package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A scale check for the whole engine pipeline at the collection sizes the product
 * review called out (100, 500 and 2000 digests): it must stay correct and finish
 * quickly, never degenerate or fail. It runs on the host JVM, so it bounds
 * algorithmic cost (the similarity graph is the quadratic step) and guards the
 * partition invariant rather than standing in for on-device timing. The time
 * budget is deliberately loose, there to catch a catastrophic blow-up, not to
 * measure device performance.
 */
class ScaleHarnessTest {
    private val topics =
        listOf(
            listOf("embedding", "vector", "latent", "representation", "space"),
            listOf("cluster", "community", "label", "propagation", "graph"),
            listOf("supervision", "pretext", "masked", "token", "objective"),
            listOf("transformer", "attention", "sequence", "context", "head"),
            listOf("dimensionality", "reduction", "compression", "variance", "projection"),
        )

    @Test
    fun handlesProductSizedCollections() {
        for (size in listOf(100, 500, 2000)) {
            runScale(size)
        }
    }

    private fun runScale(size: Int) {
        val engine = DigestEngine()
        val digests = (0 until size).map { index -> digest(index) }

        val startNanos = System.nanoTime()
        engine.load(digests)
        assertEquals(size, engine.status().digestCount)

        // Clustering is the heavy, memoized step the map, themes and graph build on.
        val clusters = engine.clusters()
        assertTrue(clusters.isNotEmpty())
        // Every digest lands in exactly one cluster: the clusters partition the set.
        assertEquals(size, clusters.sumOf { it.members.size })
        assertTrue(engine.map().isNotEmpty())
        assertTrue(engine.themeViews().isNotEmpty())
        engine.themeGraph()

        // Per-digest and whole-collection paths run without error at scale.
        assertTrue(engine.search("embedding").isNotEmpty())
        engine.related(digests.first())
        engine.rediscover()
        engine.flashcards()
        engine.export(true)
        engine.export(false)
        engine.exportResearch()

        val elapsedMs = (System.nanoTime() - startNanos) / 1_000_000
        println("scale: $size digests processed in ${elapsedMs}ms")
        assertTrue("$size digests took ${elapsedMs}ms, over the 60s budget", elapsedMs < 60_000)
    }

    private fun digest(index: Int): Digest {
        val topic = topics[index % topics.size]
        val words = (0 until 12).map { topic[(index + it) % topic.size] }
        return Digest(
            id = index.toString(),
            text = words.joinToString(" "),
            comment = "",
            provenance = Provenance(SourceType.NOTE, "Note/$index.note", null, "doc${index % 7}"),
            createdAt = index.toLong(),
            modifiedAt = index.toLong(),
            hasHandwriting = false,
        )
    }
}
