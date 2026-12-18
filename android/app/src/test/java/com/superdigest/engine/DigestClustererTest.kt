package com.superdigest.engine

import org.junit.Assert.assertEquals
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
        assertEquals(workCluster.keywords.joinToString(", "), workCluster.label)
        assertTrue(gardenCluster.keywords.contains("gardening"))
        // The summary is the text of a representative member of the cluster.
        assertTrue(workCluster.members.any { it.text == workCluster.summary })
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
    fun aSingleDigestIsOneCluster() {
        val clusters = clusterer(listOf(digest("1", "deep work focus"))).cluster()
        assertEquals(1, clusters.size)
        assertEquals(listOf("1"), clusters.first().members.map { it.id })
    }
}
