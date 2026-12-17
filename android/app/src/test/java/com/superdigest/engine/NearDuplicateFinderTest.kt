package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class NearDuplicateFinderTest {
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

    private fun finder(
        digests: List<Digest>,
        threshold: Double = NearDuplicateFinder.DEFAULT_THRESHOLD,
    ): NearDuplicateFinder = NearDuplicateFinder(digests, DigestSimilarity(digests), threshold)

    @Test
    fun groupsExactRepeatsAndLeavesUniqueDigestsAlone() {
        val digests =
            listOf(
                digest("1", "Deep work, is valuable!"),
                digest("2", "deep work is valuable"),
                digest("3", "gardening in spring"),
            )

        val groups = finder(digests).groups()

        assertEquals(1, groups.size)
        assertEquals(
            setOf("1", "2"),
            groups
                .first()
                .members
                .map { it.id }
                .toSet(),
        )
    }

    @Test
    fun groupsRewordedRepeatsAboveTheThreshold() {
        val digests =
            listOf(
                digest("1", "alpha beta"),
                digest("2", "alpha gamma"),
                digest("3", "omega sigma"),
            )

        val groups = finder(digests, threshold = 0.1).groups()

        assertEquals(1, groups.size)
        assertEquals(
            setOf("1", "2"),
            groups
                .first()
                .members
                .map { it.id }
                .toSet(),
        )
    }

    @Test
    fun collapsesAChainOfRepeatsIntoOneGroup() {
        val digests =
            listOf(
                digest("1", "same words here"),
                digest("2", "same words here"),
                digest("3", "same words here"),
            )

        val groups = finder(digests).groups()

        assertEquals(1, groups.size)
        assertEquals(listOf("1", "2", "3"), groups.first().members.map { it.id })
    }

    @Test
    fun digestsWithNoTokensAreNotGrouped() {
        val digests = listOf(digest("empty1", ""), digest("empty2", ""))
        assertTrue(finder(digests).groups().isEmpty())
    }

    @Test
    fun noDuplicatesMeansNoGroups() {
        val digests = listOf(digest("1", "alpha beta"), digest("2", "omega sigma"))
        assertTrue(finder(digests).groups().isEmpty())
    }
}
