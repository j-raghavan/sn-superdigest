package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AmbiguousBaseIdsTest {
    @Test
    fun remembersAddedIdsAndAnswersMembership() {
        val ambiguous = AmbiguousBaseIds()
        ambiguous.add("gen-abc")

        assertTrue("gen-abc" in ambiguous)
        assertFalse("gen-xyz" in ambiguous)
        assertEquals(1, ambiguous.size)
    }

    @Test
    fun roundTripsThroughJson() {
        val original = AmbiguousBaseIds()
        original.add("gen-abc")
        original.add("gen-def")

        val restored = AmbiguousBaseIds()
        assertTrue(restored.load(original.toJson()))
        assertTrue("gen-abc" in restored)
        assertTrue("gen-def" in restored)
        assertEquals(2, restored.size)
    }

    @Test
    fun aCorruptFileLoadsAsEmptyAndReturnsFalse() {
        val ambiguous = AmbiguousBaseIds()
        ambiguous.add("gen-abc")

        // A half-written file left by a power loss: degrade to empty, do not throw.
        assertFalse(ambiguous.load("{ this is not json"))
        assertEquals(0, ambiguous.size)
    }
}
