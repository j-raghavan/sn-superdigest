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
    fun mergesTwoUnmergedThemesUnderTheSmallestSignature() {
        val decisions = ThemeDecisions()
        decisions.merge("b", "a")
        assertEquals(setOf("a", "b"), decisions.groupOf("a"))
        assertEquals(setOf("a", "b"), decisions.groupOf("b"))
        // The representative is the smallest signature in the group.
        assertEquals("a", decisions.rootOf("b"))
        assertEquals("a", decisions.rootOf("a"))
    }

    @Test
    fun mergingIgnoresSelfAndIsIdempotent() {
        val decisions = ThemeDecisions()
        decisions.merge("a", "a")
        assertNull(decisions.groupOf("a"))
        decisions.merge("a", "b")
        decisions.merge("a", "b")
        assertEquals(setOf("a", "b"), decisions.groupOf("a"))
    }

    @Test
    fun mergingAddsToAnExistingGroupFromEitherSide() {
        val decisions = ThemeDecisions()
        decisions.merge("b", "c")
        decisions.merge("b", "a")
        assertEquals(setOf("a", "b", "c"), decisions.groupOf("c"))
        decisions.merge("z", "a")
        assertEquals(setOf("a", "b", "c", "z"), decisions.groupOf("z"))
    }

    @Test
    fun mergingTwoExistingGroupsUnionsThem() {
        val decisions = ThemeDecisions()
        decisions.merge("a", "b")
        decisions.merge("c", "d")
        decisions.merge("a", "c")
        assertEquals(setOf("a", "b", "c", "d"), decisions.groupOf("d"))
    }

    @Test
    fun unmergeBreaksUpTheGroupAndIgnoresAnUnknownSignature() {
        val decisions = ThemeDecisions()
        decisions.merge("a", "b")
        decisions.unmerge("a")
        assertNull(decisions.groupOf("a"))
        assertEquals("a", decisions.rootOf("a"))
        decisions.unmerge("nope")
    }

    @Test
    fun roundTripsThroughJson() {
        val decisions = ThemeDecisions()
        decisions.rename("a", "Alpha")
        decisions.pin("b", true)
        decisions.merge("m1", "m2")

        val restored = ThemeDecisions()
        restored.load(decisions.toJson())

        assertEquals("Alpha", restored.nameOf("a"))
        assertTrue(restored.isPinned("b"))
        assertNull(restored.nameOf("b"))
        assertEquals(setOf("m1", "m2"), restored.groupOf("m1"))
    }

    @Test
    fun loadReplacesExistingDecisions() {
        val decisions = ThemeDecisions()
        decisions.rename("old", "Old")
        decisions.pin("oldpin", true)
        decisions.merge("oldm1", "oldm2")

        decisions.load("""{"names":{"new":"New"},"pinned":["newpin"],"merges":[["n1","n2"]]}""")

        assertNull(decisions.nameOf("old"))
        assertFalse(decisions.isPinned("oldpin"))
        assertNull(decisions.groupOf("oldm1"))
        assertEquals("New", decisions.nameOf("new"))
        assertTrue(decisions.isPinned("newpin"))
        assertEquals(setOf("n1", "n2"), decisions.groupOf("n2"))
    }

    @Test
    fun loadsAnEmptyObject() {
        val decisions = ThemeDecisions()
        decisions.load("{}")
        assertNull(decisions.nameOf("x"))
        assertFalse(decisions.isPinned("x"))
        assertNull(decisions.groupOf("x"))
    }

    @Test
    fun loadReportsSuccessForTheJsonItWrites() {
        val original = ThemeDecisions()
        original.rename("a", "Alpha")
        assertTrue(ThemeDecisions().load(original.toJson()))
    }

    @Test
    fun aCorruptFileLeavesNoChoicesRatherThanThrowing() {
        val decisions = ThemeDecisions()
        decisions.rename("a", "Alpha")
        decisions.pin("b", true)
        // A write cut short by a power loss leaves a truncated, unparseable file.
        assertFalse(decisions.load("""{"names":{"a":"Al"""))
        assertNull(decisions.nameOf("a"))
        assertFalse(decisions.isPinned("b"))
    }

    @Test
    fun aWrongShapeLeavesNoChoices() {
        val decisions = ThemeDecisions()
        decisions.pin("b", true)
        // Parseable JSON, wrong shape: pinned is a string, not an array.
        assertFalse(decisions.load("""{"pinned":"nope"}"""))
        assertFalse(decisions.isPinned("b"))
    }
}
