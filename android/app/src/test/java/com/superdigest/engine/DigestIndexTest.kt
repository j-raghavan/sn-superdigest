package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DigestIndexTest {
    private fun digest(
        id: String,
        text: String,
        comment: String = "",
        docName: String = "doc",
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = comment,
            provenance =
                Provenance(
                    type = SourceType.NOTE,
                    path = "Note/$docName.note",
                    page = null,
                    documentName = docName,
                ),
            createdAt = 0,
            modifiedAt = 0,
            hasHandwriting = false,
        )

    @Test
    fun returnsOnlyDigestsContainingTheTerm() {
        val index = DigestIndex(listOf(digest("1", "alpha beta"), digest("2", "gamma")))
        val results = index.search("alpha")
        assertEquals(listOf("1"), results.map { it.digest.id })
    }

    @Test
    fun aRarerTermLiftsItsDigestAboveOnesMatchedOnlyByACommonTerm() {
        val index =
            DigestIndex(
                listOf(
                    digest("1", "shared unique"),
                    digest("2", "shared"),
                    digest("3", "shared"),
                ),
            )
        val results = index.search("shared unique")
        assertEquals("1", results.first().digest.id)
        assertTrue(results.first().score > results[1].score)
    }

    @Test
    fun aHigherTermFrequencyLiftsScore() {
        val index = DigestIndex(listOf(digest("twice", "term term"), digest("once", "term")))
        val results = index.search("term")
        assertEquals("twice", results.first().digest.id)
    }

    @Test
    fun indexesCommentAndDocumentNameNotJustText() {
        val index =
            DigestIndex(
                listOf(
                    digest("c", "nothing", comment = "kiwi"),
                    digest("n", "nothing", docName = "Mango"),
                ),
            )
        assertEquals(listOf("c"), index.search("kiwi").map { it.digest.id })
        assertEquals(listOf("n"), index.search("mango").map { it.digest.id })
    }

    @Test
    fun tokenizesTheQueryCaseInsensitively() {
        val index = DigestIndex(listOf(digest("1", "Hello World")))
        assertEquals(listOf("1"), index.search("WORLD").map { it.digest.id })
    }

    @Test
    fun emptyOrPunctuationOnlyQueryReturnsNothing() {
        val index = DigestIndex(listOf(digest("1", "alpha")))
        assertTrue(index.search("").isEmpty())
        assertTrue(index.search("!! ?").isEmpty())
    }

    @Test
    fun aTermNotInTheCorpusReturnsNothing() {
        val index = DigestIndex(listOf(digest("1", "alpha")))
        assertTrue(index.search("zzz").isEmpty())
    }

    @Test
    fun respectsTheResultLimit() {
        val index =
            DigestIndex(
                listOf(digest("1", "item"), digest("2", "item"), digest("3", "item")),
            )
        assertEquals(2, index.search("item", limit = 2).size)
    }

    @Test
    fun anEmptyIndexReturnsNothing() {
        assertTrue(DigestIndex(emptyList()).search("anything").isEmpty())
    }
}
