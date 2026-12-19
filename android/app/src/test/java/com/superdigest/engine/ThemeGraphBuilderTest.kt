package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeGraphBuilderTest {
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

    private fun theme(
        label: String,
        members: List<Digest>,
    ): Cluster = Cluster(label = label, keywords = listOf(label.lowercase()), summary = members.first().text, members = members)

    @Test
    fun connectsThemesThatShareIdeasAcrossTheBoundary() {
        val a1 = digest("a1", "machine learning models training data")
        val a2 = digest("a2", "machine learning neural networks")
        val b1 = digest("b1", "machine learning clustering analysis")
        val b2 = digest("b2", "gardening tomatoes soil spring")
        val all = listOf(a1, a2, b1, b2)
        val clusters = listOf(theme("Learning", listOf(a1, a2)), theme("Clustering", listOf(b1, b2)))

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(all), LinkDecisions()).build()

        assertEquals(listOf("Learning", "Clustering"), graph.themes.map { it.label })
        assertEquals(listOf(2, 2), graph.themes.map { it.size })
        val link = graph.links.single()
        assertEquals(0, link.a)
        assertEquals(1, link.b)
        assertTrue("shared machine-learning vocabulary links the themes", link.weight >= 1)
        assertFalse(link.confirmed)
    }

    @Test
    fun dropsSuperficialMatchesBelowTheSimilarityFloor() {
        val a = digest("a", "deep work focus concentration")
        val b = digest("b", "gardening tomatoes soil spring")
        val clusters = listOf(theme("Work", listOf(a)), theme("Garden", listOf(b)))

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(listOf(a, b)), LinkDecisions()).build()

        assertTrue("themes with no shared ideas have no connection", graph.links.isEmpty())
    }

    @Test
    fun confirmedLinkBridgesThemesEvenWithNoSharedWords() {
        val a = digest("a", "deep work focus concentration")
        val b = digest("b", "gardening tomatoes soil spring")
        val clusters = listOf(theme("Work", listOf(a)), theme("Garden", listOf(b)))
        val links = LinkDecisions().apply { approve("a", "b") }

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(listOf(a, b)), links).build()

        val link = graph.links.single()
        assertTrue(link.confirmed)
        assertEquals(0, link.a)
        assertEquals(1, link.b)
    }

    @Test
    fun confirmedLinksSortAheadOfSuggestedOnes() {
        val a1 = digest("a1", "alpha beta gamma delta")
        val a2 = digest("a2", "alpha beta gamma epsilon")
        val b1 = digest("b1", "alpha beta clustering analysis")
        val c1 = digest("c1", "zeta eta theta iota")
        val all = listOf(a1, a2, b1, c1)
        val clusters =
            listOf(
                theme("A", listOf(a1, a2)),
                theme("B", listOf(b1)),
                theme("C", listOf(c1)),
            )
        // Confirm a cross-theme link from A to the otherwise-unrelated C.
        val links = LinkDecisions().apply { approve("a1", "c1") }

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(all), links).build()

        assertTrue(graph.links.first().confirmed)
    }

    @Test
    fun ignoresAConfirmedPartnerThatBelongsToNoTheme() {
        val a = digest("a", "machine learning models training")
        val clusters = listOf(theme("Only", listOf(a)))
        // The confirmed partner "ghost" is in no cluster on the graph.
        val links = LinkDecisions().apply { approve("a", "ghost") }

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(listOf(a)), links).build()

        assertTrue(graph.links.isEmpty())
    }

    @Test
    fun ignoresAConfirmedPartnerInTheSameTheme() {
        val a1 = digest("a1", "deep work focus concentration")
        val a2 = digest("a2", "gardening tomatoes soil spring")
        val clusters = listOf(theme("Only", listOf(a1, a2)))
        // The two are confirmed partners but sit in the same theme, so there is no
        // cross-theme connection to draw.
        val links = LinkDecisions().apply { approve("a1", "a2") }

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(listOf(a1, a2)), links).build()

        assertTrue(graph.links.isEmpty())
    }

    @Test
    fun countsAConfirmedPairOnceEvenWhenItIsAlsoASimilarityNeighbour() {
        val a = digest("a", "machine learning models training")
        val b = digest("b", "machine learning models analysis")
        val clusters = listOf(theme("A", listOf(a)), theme("B", listOf(b)))
        val links = LinkDecisions().apply { approve("a", "b") }

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(listOf(a, b)), links).build()

        val link = graph.links.single()
        assertTrue(link.confirmed)
        // Each direction counts the confirmed pair once; the similarity pass skips
        // it, so the weight is exactly two, not four.
        assertEquals(2, link.weight)
    }

    @Test
    fun breaksWeightTiesByThemeOrder() {
        val x0 = digest("x0", "alpha beta gamma")
        val x1 = digest("x1", "alpha beta gamma")
        val x2 = digest("x2", "alpha beta gamma")
        val all = listOf(x0, x1, x2)
        val clusters =
            listOf(theme("Zero", listOf(x0)), theme("One", listOf(x1)), theme("Two", listOf(x2)))

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(all), LinkDecisions()).build()

        // All three pairs tie on weight and confirmation, so they order by index.
        assertEquals(listOf(0 to 1, 0 to 2, 1 to 2), graph.links.map { it.a to it.b })
    }

    @Test
    fun ignoresNeighboursOutsideTheGraphsThemes() {
        // A digest present in the similarity model but in no listed cluster must
        // not create a link, since it belongs to no theme on the graph.
        val a = digest("a", "machine learning models training")
        val orphan = digest("orphan", "machine learning models training")
        val clusters = listOf(theme("Only", listOf(a)))

        val graph = ThemeGraphBuilder(clusters, DigestSimilarity(listOf(a, orphan)), LinkDecisions()).build()

        assertEquals(1, graph.themes.size)
        assertTrue(graph.links.isEmpty())
        assertNull(graph.links.firstOrNull())
    }
}
