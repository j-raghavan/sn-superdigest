package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FlashcardsTest {
    private fun digest(
        id: String,
        text: String,
        documentName: String = "Book",
        page: String? = null,
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = "",
            provenance = Provenance(SourceType.DOCUMENT, "Source/$documentName", page, documentName),
            createdAt = 1,
            modifiedAt = 1,
            hasHandwriting = false,
        )

    @Test
    fun hidesTheMostSalientWordAndNamesTheSource() {
        val cards = Flashcards.from(listOf(digest("1", "deep work builds concentration", page = "17")), 10)

        assertEquals(1, cards.size)
        val card = cards.first()
        // "concentration" is the longest salient word, so it is the one hidden.
        assertEquals("concentration", card.answer)
        assertEquals("deep work builds _____", card.prompt)
        assertEquals("Book p.17", card.source)
    }

    @Test
    fun blanksTheWordCaseInsensitivelyAndKeepsItsSpelling() {
        val cards = Flashcards.from(listOf(digest("1", "Resilience and resilience again")), 10)
        // The answer keeps the word's original spelling, not a lowercased token.
        assertEquals("Resilience", cards.first().answer)
        // Only the first occurrence is blanked.
        assertEquals("_____ and resilience again", cards.first().prompt)
    }

    @Test
    fun scopesTheCardToOneSentenceNotTheWholePassage() {
        val passage =
            "The opening sentence is about concentration. " +
                "A second sentence follows here. And a third sentence too."
        val card = Flashcards.from(listOf(digest("1", passage)), 10).first()

        assertTrue(card.prompt.contains("_____"))
        // Later sentences are not dragged into the card.
        assertTrue(!card.prompt.contains("second sentence"))
        assertTrue(!card.prompt.contains("third sentence"))
    }

    @Test
    fun clampsAVeryLongSentenceToAWindowAroundTheWord() {
        val filler = "lorem ".repeat(40)
        val card = Flashcards.from(listOf(digest("1", filler + "extraordinarily " + filler)), 10).first()

        assertEquals("extraordinarily", card.answer)
        assertTrue(card.prompt.contains("_____"))
        // The card stays short and is marked as a window.
        assertTrue(card.prompt.length <= 220)
        assertTrue(card.prompt.contains("..."))
    }

    @Test
    fun passagesWithNoSalientWordMakeNoCard() {
        val cards = Flashcards.from(listOf(digest("1", "it is a to of")), 10)
        assertTrue(cards.isEmpty())
    }

    @Test
    fun countCapsTheNumberOfCardsAndZeroYieldsNone() {
        val digests = (1..5).map { digest(it.toString(), "concept number $it matters") }
        assertEquals(2, Flashcards.from(digests, 2).size)
        assertTrue(Flashcards.from(digests, 0).isEmpty())
    }

    @Test
    fun aSourceWithoutAPageOmitsThePage() {
        val cards = Flashcards.from(listOf(digest("1", "clarity matters most", documentName = "Notes")), 10)
        assertEquals("Notes", cards.first().source)
    }
}
