package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ClusterSnapshotTest {
    private fun digest(id: String): Digest =
        Digest(
            id = id,
            text = "text $id",
            comment = "",
            provenance = Provenance(SourceType.NOTE, "Note/$id.note", null, id),
            createdAt = 0,
            modifiedAt = 0,
            hasHandwriting = false,
        )

    private val a = digest("1")
    private val b = digest("2")
    private val c = digest("3")
    private val byId = listOf(a, b, c).associateBy { it.id }

    private val clusters =
        listOf(
            Cluster("Work", listOf("deep", "work"), "deep work focus", listOf(a, b)),
            Cluster("Garden", listOf("tomatoes"), "gardening tomatoes", listOf(c)),
        )

    @Test
    fun aSnapshotRoundTripsToTheSameThemesWhenTheKeyMatches() {
        val restored = ClusterSnapshot.decode(ClusterSnapshot.encode("k1", clusters), "k1", byId)

        assertEquals(clusters.map { it.label }, restored?.map { it.label })
        assertEquals(clusters.map { it.keywords }, restored?.map { it.keywords })
        assertEquals(clusters.map { it.summary }, restored?.map { it.summary })
        assertEquals(
            clusters.map { cluster -> cluster.members.map { it.id } },
            restored?.map { cluster -> cluster.members.map { it.id } },
        )
    }

    @Test
    fun aDifferentKeyRejectsTheSnapshot() {
        assertNull(ClusterSnapshot.decode(ClusterSnapshot.encode("k1", clusters), "k2", byId))
    }

    @Test
    fun corruptTextDegradesToNull() {
        assertNull(ClusterSnapshot.decode("{not json", "k1", byId))
    }

    @Test
    fun aMemberNoLongerInTheCorpusRejectsTheSnapshot() {
        // The snapshot references digest 3, but the current corpus no longer holds
        // it, so a partial theme is never served: the whole snapshot is rejected.
        val smaller = mapOf(a.id to a, b.id to b)
        assertNull(ClusterSnapshot.decode(ClusterSnapshot.encode("k1", clusters), "k1", smaller))
    }
}
