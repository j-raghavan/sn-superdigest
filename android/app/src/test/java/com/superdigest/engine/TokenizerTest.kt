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
        // "a", "i" and "o" fall below the minimum length and are dropped.
        assertEquals(listOf("to", "db"), Tokenizer.tokenize("a to I/O db"))
    }

    @Test
    fun keepsLettersAndNumbersAcrossScripts() {
        assertEquals(listOf("h2o", "café", "数据"), Tokenizer.tokenize("H2O café 数据"))
    }

    @Test
    fun returnsEmptyForBlankOrPunctuationOnly() {
        assertEquals(emptyList<String>(), Tokenizer.tokenize("  ,.! "))
    }
}
