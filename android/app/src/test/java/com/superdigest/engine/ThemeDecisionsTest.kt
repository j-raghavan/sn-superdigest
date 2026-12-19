package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeDecisionsTest {
    @Test
    fun renamesAndClearsWithABlankName() {
        val decisions = ThemeDecisions()
        decisions.rename("sig", "  Focus  ")
        assertEquals("Focus", decisions.nameOf("sig"))
        decisions.rename("sig", "   ")
        assertNull(decisions.nameOf("sig"))
    }

    @Test
    fun pinsAndUnpins() {
        val decisions = ThemeDecisions()
        assertFalse(decisions.isPinned("sig"))
        decisions.pin("sig", true)
        assertTrue(decisions.isPinned("sig"))
        decisions.pin("sig", false)
        assertFalse(decisions.isPinned("sig"))
    }

    @Test
    fun roundTripsThroughJson() {
        val decisions = ThemeDecisions()
        decisions.rename("a", "Alpha")
        decisions.pin("b", true)

        val restored = ThemeDecisions()
        restored.load(decisions.toJson())

        assertEquals("Alpha", restored.nameOf("a"))
        assertTrue(restored.isPinned("b"))
        assertNull(restored.nameOf("b"))
    }

    @Test
    fun loadReplacesExistingDecisions() {
        val decisions = ThemeDecisions()
        decisions.rename("old", "Old")
        decisions.pin("oldpin", true)

        decisions.load("""{"names":{"new":"New"},"pinned":["newpin"]}""")

        assertNull(decisions.nameOf("old"))
        assertFalse(decisions.isPinned("oldpin"))
        assertEquals("New", decisions.nameOf("new"))
        assertTrue(decisions.isPinned("newpin"))
    }

    @Test
    fun loadsAnEmptyObject() {
        val decisions = ThemeDecisions()
        decisions.load("{}")
        assertNull(decisions.nameOf("x"))
        assertFalse(decisions.isPinned("x"))
    }
}
