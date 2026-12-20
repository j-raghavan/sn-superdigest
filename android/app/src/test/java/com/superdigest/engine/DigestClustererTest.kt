package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DigestClustererTest {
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

    private fun clusterer(digests: List<Digest>): DigestClusterer = DigestClusterer(digests, DigestSimilarity(digests))

    @Test
    fun separatesDigestsIntoThemesAndLabelsEach() {
        val digests =
            listOf(
                digest("1", "deep work focus concentration"),
                digest("2", "deep work focus attention"),
                digest("3", "gardening tomatoes soil spring"),
                digest("4", "gardening tomatoes soil summer"),
            )

        val clusters = clusterer(digests).cluster()

        assertEquals(2, clusters.size)
        val byMembers = clusters.associateBy { c -> c.members.map { it.id }.toSet() }
        val workCluster = byMembers.getValue(setOf("1", "2"))
        val gardenCluster = byMembers.getValue(setOf("3", "4"))
        assertTrue(workCluster.keywords.contains("deep"))
        // The members share the phrase "deep work focus", so the label is that
        // recurring key phrase, Title Case, rather than the top single words.
        assertEquals("Deep Work Focus", workCluster.label)
        assertTrue(gardenCluster.keywords.contains("gardening"))
        // The summary is the text of a representative member of the cluster.
        assertTrue(workCluster.members.any { it.text == workCluster.summary })
    }

    @Test
    fun aThresholdAboveEverySimilarityLeavesEachDigestItsOwnTheme() {
        val digests =
            listOf(
                digest("1", "deep work focus concentration"),
                digest("2", "deep work focus attention"),
                digest("3", "gardening tomatoes soil spring"),
            )
        // Cosine never exceeds 1, so a floor above it filters every edge: no pair
        // clears the bar to join, so each digest stays its own theme.
        val clusters = DigestClusterer(digests, DigestSimilarity(digests), edgeThreshold = 2.0).cluster()
        assertEquals(digests.size, clusters.size)
    }

    @Test
    fun aLongSummaryIsTruncated() {
        val long = "alpha ".repeat(60).trim()
        val clusters = clusterer(listOf(digest("1", long), digest("2", long))).cluster()
        val summary = clusters.first().summary
        assertTrue(summary.endsWith("..."))
        assertTrue(summary.length < long.length)
    }

    @Test
    fun aDigestWithNoNeighboursIsItsOwnCluster() {
        val digests =
            listOf(
                digest("1", "deep work focus"),
                digest("2", "deep work focus"),
                digest("3", "lonely unrelated phrasing"),
            )

        val clusters = clusterer(digests).cluster()

        assertEquals(2, clusters.size)
        val lonely = clusters.single { it.members.size == 1 }
        assertEquals("3", lonely.members.first().id)
        assertTrue(lonely.keywords.contains("lonely"))
    }

    @Test
    fun labelsDropNumbersAndDuplicateWordForms() {
        val digests =
            listOf(
                digest("1", "embedding embeddings vector 2025 similarity"),
                digest("2", "embedding embeddings vector 2025 search"),
            )

        val cluster = clusterer(digests).cluster().first { it.members.size == 2 }

        // No purely numeric keyword survives, and only one of embedding/embeddings.
        assertFalse(cluster.keywords.any { it.first().isDigit() })
        assertEquals(1, cluster.keywords.count { it.startsWith("embedding") })
        assertTrue(cluster.label.first().isUpperCase())
        assertFalse(cluster.label.contains(","))
    }

    @Test
    fun aSingleDigestIsOneCluster() {
        val clusters = clusterer(listOf(digest("1", "deep work focus"))).cluster()
        assertEquals(1, clusters.size)
        assertEquals(listOf("1"), clusters.first().members.map { it.id })
    }

    @Test
    fun keepsKnownAcronymsUpperCasedInLabels() {
        val digests =
            listOf(
                digest("1", "ai models foundation reasoning"),
                digest("2", "ai models foundation planning"),
            )

        val cluster = clusterer(digests).cluster().first { it.members.size == 2 }

        assertTrue(cluster.keywords.contains("ai"))
        // The acronym stays upper-cased even inside a multi-word phrase label.
        assertEquals("AI Models Foundation", cluster.label)
    }

    @Test
    fun namesAThemeWithNoDistinctiveKeywordsUnclassified() {
        // Only numeric tokens, which are dropped as keywords, so the theme has
        // no name of its own.
        val cluster = clusterer(listOf(digest("1", "2025 2026 404"))).cluster().first()

        assertTrue(cluster.keywords.isEmpty())
        assertEquals("Unclassified", cluster.label)
    }

    @Test
    fun representativeIsTheMemberMostSimilarToTheWholeTheme() {
        // A hub shares terms with both others, which share nothing with each
        // other, so the hub has the greatest summed similarity to the theme and
        // is its representative (its text becomes the summary). The three join one
        // theme because each of the others connects only through the hub.
        val digests =
            listOf(
                digest("hub", "alpha beta gamma delta"),
                digest("left", "alpha beta"),
                digest("right", "gamma delta"),
            )

        val cluster = clusterer(digests).cluster().single()

        assertEquals(3, cluster.members.size)
        assertEquals("alpha beta gamma delta", cluster.summary)
    }
}
