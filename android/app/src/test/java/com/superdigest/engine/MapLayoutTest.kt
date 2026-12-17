package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MapLayoutTest {
    private fun cluster(
        label: String,
        size: Int,
    ): Cluster {
        val members =
            (0 until size).map { i ->
                Digest(
                    id = "$label-$i",
                    text = label,
                    comment = "",
                    provenance = Provenance(SourceType.NOTE, "Note/$label.note", null, label),
                    createdAt = 0,
                    modifiedAt = 0,
                    hasHandwriting = false,
                )
            }
        return Cluster(label = label, keywords = listOf(label), summary = label, members = members)
    }

    @Test
    fun emptyInputGivesNoNodes() {
        assertTrue(MapLayout.layout(emptyList()).isEmpty())
    }

    @Test
    fun placesEveryNodeInsideTheUnitSquare() {
        val nodes = MapLayout.layout(listOf(cluster("a", 3), cluster("b", 2), cluster("c", 1)))
        assertEquals(3, nodes.size)
        for (node in nodes) {
            assertTrue(node.x in 0.0..1.0)
            assertTrue(node.y in 0.0..1.0)
            assertTrue(node.radius in 0.0..1.0)
        }
    }

    @Test
    fun biggerThemesGetBiggerNodesAndComeFirst() {
        val nodes = MapLayout.layout(listOf(cluster("small", 2), cluster("big", 10)))
        assertEquals("big", nodes.first().cluster.label)
        assertTrue(nodes.first().radius > nodes.last().radius)
    }

    @Test
    fun showsAtMostTheCapAndKeepsTheLargest() {
        val many = (1..20).map { cluster("c$it", it) }
        val nodes = MapLayout.layout(many)
        assertEquals(MapLayout.MAX_NODES, nodes.size)
        // The 20-member cluster is the largest and must be shown.
        assertTrue(nodes.any { it.cluster.label == "c20" })
        assertTrue(nodes.none { it.cluster.label == "c1" })
    }
}
