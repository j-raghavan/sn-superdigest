package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The soft-delete store: the digest ids the user removed from SuperDigest. A pure
 * set keyed on the stable digest id, serialized so a removal survives a restart and
 * degrading to "nothing hidden" on a corrupt file.
 */
class HiddenDigestsTest {
    @Test
    fun hideRecordsAnIdAndContainsReportsIt() {
        val store = HiddenDigests()
        assertFalse(store.contains("gen-1"))

        store.hide("gen-1")

        assertTrue(store.contains("gen-1"))
        assertEquals(1, store.size)
    }

    @Test
    fun hideIsIdempotent() {
        val store = HiddenDigests()
        store.hide("gen-1")
        store.hide("gen-1")
        assertEquals(1, store.size)
    }

    @Test
    fun unhideRemovesAnIdAndIsIdempotent() {
        val store = HiddenDigests()
        store.hide("gen-1")

        store.unhide("gen-1")
        store.unhide("gen-1") // already gone: no-op, does not throw

        assertFalse(store.contains("gen-1"))
        assertEquals(0, store.size)
    }

    @Test
    fun serializesAndLoadsBackTheSameIdsInOrder() {
        val store = HiddenDigests()
        store.hide("gen-2")
        store.hide("gen-1")
        val json = store.toJson()

        val restored = HiddenDigests()
        assertTrue(restored.load(json))
        assertTrue(restored.contains("gen-1"))
        assertTrue(restored.contains("gen-2"))
        assertEquals(2, restored.size)
    }

    @Test
    fun loadReplacesAnyExistingContents() {
        val store = HiddenDigests()
        store.hide("old")
        store.load(HiddenDigests().also { it.hide("new") }.toJson())
        assertFalse(store.contains("old"))
        assertTrue(store.contains("new"))
    }

    @Test
    fun loadOfCorruptTextReturnsFalseAndLeavesTheSetEmpty() {
        val store = HiddenDigests()
        store.hide("gen-1")

        assertFalse(store.load("not json"))

        assertEquals(0, store.size)
        assertFalse(store.contains("gen-1"))
    }
}
