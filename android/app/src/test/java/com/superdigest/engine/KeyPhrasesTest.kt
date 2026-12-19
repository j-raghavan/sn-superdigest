package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class KeyPhrasesTest {
    @Test
    fun findsARecurringPhraseAcrossTexts() {
        val phrase = KeyPhrases.topPhrase(listOf("machine learning models", "machine learning systems"))
        assertEquals("machine learning", phrase)
    }

    @Test
    fun prefersTheLongerPhraseOnACountTie() {
        val phrase = KeyPhrases.topPhrase(listOf("deep work focus", "deep work focus"))
        assertEquals("deep work focus", phrase)
    }

    @Test
    fun returnsNullWhenNoPhraseRecurs() {
        assertNull(KeyPhrases.topPhrase(listOf("alpha beta", "gamma delta")))
    }

    @Test
    fun returnsNullWhenThereIsNoAdjacentContentPair() {
        // All stop words, so the filtered token stream has no pairs to count.
        assertNull(KeyPhrases.topPhrase(listOf("the a", "of to")))
    }
}
