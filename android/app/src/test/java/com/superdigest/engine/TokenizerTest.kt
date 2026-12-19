package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Test

class TokenizerTest {
    @Test
    fun lowercasesAndSplitsOnNonWordRuns() {
        assertEquals(
            listOf("event", "sourcing", "retries"),
            Tokenizer.tokenize("Event-Sourcing, retries!"),
        )
    }

    @Test
    fun dropsTokensShorterThanTwoCharacters() {
        // "a", "i" and "o" fall below the minimum length; "to" is a stop word.
        assertEquals(listOf("db"), Tokenizer.tokenize("a to I/O db"))
    }

    @Test
    fun dropsCommonStopWords() {
        // Function words carry no topic signal, so they are removed before
        // search, similarity and the cluster labels see them.
        assertEquals(
            listOf("quick", "brown", "fox"),
            Tokenizer.tokenize("The quick and the brown fox"),
        )
    }

    @Test
    fun keepsLettersAndNumbersAcrossScripts() {
        assertEquals(listOf("h2o", "café", "数据"), Tokenizer.tokenize("H2O café 数据"))
    }

    @Test
    fun returnsEmptyForBlankOrPunctuationOnly() {
        assertEquals(emptyList<String>(), Tokenizer.tokenize("  ,.! "))
    }

    @Test
    fun rejoinsWordsBrokenByOcrHyphenation() {
        // "exper- tise" is one word split across a line by OCR; a real compound
        // like "self-supervised" (no space) still splits on the hyphen.
        assertEquals(
            listOf("expertise", "matters", "self", "supervised"),
            Tokenizer.tokenize("exper- tise matters self-supervised"),
        )
    }

    @Test
    fun dropsAcademicConnectiveStopWords() {
        assertEquals(
            listOf("models", "scale"),
            Tokenizer.tokenize("however models thus scale therefore"),
        )
    }
}
