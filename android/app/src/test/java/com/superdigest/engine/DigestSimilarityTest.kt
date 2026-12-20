package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.sqrt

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

    @Test
    fun aTermInTheMajorityOfDigestsDoesNotJustifyAConnection() {
        // "engineering" is in five of six digests, so it is corpus-wide noise.
        val corpus =
            listOf(
                digest("1", "engineering alpha beta"),
                digest("2", "engineering alpha beta"),
                digest("3", "engineering gamma"),
                digest("4", "engineering delta"),
                digest("5", "engineering epsilon"),
                digest("6", "zeta"),
            )
        val model = DigestSimilarity(corpus)

        val neighbours = model.related(corpus[0])

        // Only digest 2 shares a distinctive term; 3, 4 and 5 share only the
        // corpus-wide "engineering", so they are dropped rather than suggested.
        assertEquals(listOf("2"), neighbours.map { it.digest.id })
        // And "engineering" is never shown as the reason, even for the kept neighbour.
        assertEquals(setOf("alpha", "beta"), neighbours[0].sharedTerms.toSet())
    }

    @Test
    fun aGenericOnlyOverlapYieldsNoSharedTermsAndNoSuggestion() {
        // "engineering" is in all five, so it is generic; every pair shares only it.
        val corpus =
            listOf(
                digest("1", "engineering alpha"),
                digest("2", "engineering beta"),
                digest("3", "engineering gamma"),
                digest("4", "engineering delta"),
                digest("5", "engineering epsilon"),
            )
        val model = DigestSimilarity(corpus)

        // neighbourOf still answers (confirmed links are pinned elsewhere), but the
        // generic term is not offered as a reason.
        assertTrue(model.neighbourOf(corpus[0], corpus[1])!!.sharedTerms.isEmpty())
        // related drops the generic-only pairs entirely.
        assertTrue(model.related(corpus[0]).isEmpty())
    }

    @Test
    fun unitWeightedTermsHaveLengthOneAndAreEmptyForAnUnknownDigest() {
        val unit = similarity.unitWeightedTerms(corpus[0])

        assertEquals(1.0, sqrt(unit.values.sumOf { it * it }), 1e-9)
        // A digest the model never saw has no vector to scale.
        assertTrue(similarity.unitWeightedTerms(digest("absent", "nothing")).isEmpty())
    }

    @Test
    fun unitWeightedTermsAreEmptyForADigestWithNoTokens() {
        // Empty text and comment tokenize to nothing, so the vector is zero and
        // has no unit length: the clusterer must get an empty map, not a divide by
        // zero.
        val blank = digest("blank", "")
        val model = DigestSimilarity(listOf(blank, corpus[0]))

        assertTrue(model.unitWeightedTerms(blank).isEmpty())
    }
}
