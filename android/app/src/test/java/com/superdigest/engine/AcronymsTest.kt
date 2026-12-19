package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Test

class AcronymsTest {
    @Test
    fun upperCasesKnownAcronyms() {
        assertEquals("AI", Acronyms.display("ai"))
        assertEquals("CLIP", Acronyms.display("clip"))
        assertEquals("PCA", Acronyms.display("pca"))
    }

    @Test
    fun titleCasesOrdinaryWords() {
        assertEquals("Foundation", Acronyms.display("foundation"))
        assertEquals("Clustering", Acronyms.display("clustering"))
    }
}
