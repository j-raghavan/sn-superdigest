package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DigestSimilarityTest {
    private fun digest(
        id: String,
        text: String,
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = "",
            // documentName "x" is a single character, so the tokenizer drops it and
            // only the text contributes: the corpus has no shared token by accident.
            provenance = Provenance(SourceType.NOTE, "Note/$id.note", null, "x"),
            createdAt = 0,
            modifiedAt = 0,
            hasHandwriting = false,
        )

    private val corpus =
        listOf(
            digest("1", "alpha beta gamma"),
            digest("2", "alpha beta gamma"),
            digest("3", "alpha delta"),
            digest("4", "omega sigma"),
        )
    private val similarity = DigestSimilarity(corpus)

    @Test
    fun relatedRanksNearestFirstAndExcludesSelfAndNonOverlap() {
        val neighbours = similarity.related(corpus[0])

        assertEquals(listOf("2", "3"), neighbours.map { it.digest.id })
        assertTrue(neighbours[0].similarity > neighbours[1].similarity)
        // The identical neighbour shares all three terms; the partial one shares only "alpha".
        assertEquals(setOf("alpha", "beta", "gamma"), neighbours[0].sharedTerms.toSet())
        assertEquals(listOf("alpha"), neighbours[1].sharedTerms)
    }

    @Test
    fun identicalDigestsAreMaximallySimilar() {
        assertEquals(1.0, similarity.similarity(corpus[0], corpus[1]), 1e-9)
    }

    @Test
    fun disjointDigestsAreNotSimilar() {
        assertEquals(0.0, similarity.similarity(corpus[0], corpus[3]), 1e-9)
    }

    @Test
    fun aDigestNotInTheCorpusHasNoNeighboursAndZeroSimilarity() {
        val stranger = digest("99", "alpha beta gamma")
        assertTrue(similarity.related(stranger).isEmpty())
        assertEquals(0.0, similarity.similarity(stranger, corpus[0]), 1e-9)
    }

    @Test
    fun aDigestIsResolvedByIdWhenItIsADifferentInstance() {
        val sameIdOtherInstance = digest("1", "unrelated words entirely")
        // Resolves to corpus[0] by id, so it is as similar to corpus[1] as corpus[0] is.
        assertEquals(1.0, similarity.similarity(sameIdOtherInstance, corpus[1]), 1e-9)
    }

    @Test
    fun neighbourOfGivesTheRelationForAKnownPairAndNullForAnUnknownOne() {
        val neighbour = similarity.neighbourOf(corpus[0], corpus[2])
        assertEquals("3", neighbour!!.digest.id)
        assertEquals(listOf("alpha"), neighbour.sharedTerms)
        assertEquals(null, similarity.neighbourOf(corpus[0], digest("99", "alpha")))
    }

    @Test
    fun weightedTermsAreEmptyForADigestNotInTheCorpus() {
        assertTrue(similarity.weightedTerms(digest("99", "alpha beta gamma")).isEmpty())
    }

    @Test
    fun similarityIsZeroWhenEitherDigestIsUnknown() {
        val stranger = digest("99", "zzz")
        // Second unknown, then first unknown: both guard arms return zero.
        assertEquals(0.0, similarity.similarity(corpus[0], stranger), 1e-9)
        assertEquals(0.0, similarity.similarity(stranger, corpus[0]), 1e-9)
    }

    @Test
    fun aDigestWithNoTokensHasNoNeighboursAndZeroSimilarity() {
        val withEmpty = listOf(digest("empty", ""), digest("full", "alpha beta"))
        val model = DigestSimilarity(withEmpty)

        assertTrue(model.related(withEmpty[0]).isEmpty())
        assertEquals(0.0, model.similarity(withEmpty[0], withEmpty[1]), 1e-9)
    }
}
