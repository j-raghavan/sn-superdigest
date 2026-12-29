package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The user-keyword store: the words a reader attached to a digest themselves. Keyed
 * on the stable digest id, kept in add order, trimmed, blanks dropped and
 * case-insensitive duplicates folded; serialized so the keywords survive a restart
 * and degrading to "none" on a corrupt file.
 */
class DigestKeywordsTest {
    @Test
    fun addKeepsKeywordsInOrderPerDigest() {
        val store = DigestKeywords()
        store.add("gen-1", "deep work")
        store.add("gen-1", "focus")

        assertEquals(listOf("deep work", "focus"), store.of("gen-1"))
        assertEquals(emptyList<String>(), store.of("gen-2"))
    }

    @Test
    fun addTrimsAndIgnoresBlankKeywords() {
        val store = DigestKeywords()
        store.add("gen-1", "  spaced  ")
        store.add("gen-1", "   ")

        assertEquals(listOf("spaced"), store.of("gen-1"))
    }

    @Test
    fun addFoldsCaseInsensitiveDuplicates() {
        val store = DigestKeywords()
        store.add("gen-1", "Deep")
        store.add("gen-1", "deep")

        assertEquals(listOf("Deep"), store.of("gen-1"))
    }

    @Test
    fun removeIsCaseInsensitiveAndDropsTheIdWhenItsLastKeywordGoes() {
        val store = DigestKeywords()
        store.add("gen-1", "Focus")

        store.remove("gen-1", " focus ")

        assertEquals(emptyList<String>(), store.of("gen-1"))
        // The id is dropped from the store, so it does not serialize an empty array.
        assertEquals("{}", store.toJson())
    }

    @Test
    fun removeLeavesTheDigestsOtherKeywords() {
        val store = DigestKeywords()
        store.add("gen-1", "focus")
        store.add("gen-1", "depth")

        store.remove("gen-1", "focus")

        assertEquals(listOf("depth"), store.of("gen-1"))
    }

    @Test
    fun removeAKeywordTheDigestDoesNotHaveIsANoOp() {
        val store = DigestKeywords()
        store.add("gen-1", "focus")

        store.remove("gen-1", "absent")
        store.remove("gen-2", "focus") // unknown id

        assertEquals(listOf("focus"), store.of("gen-1"))
    }

    @Test
    fun serializesAndLoadsBackTheMapping() {
        val store = DigestKeywords()
        store.add("gen-1", "deep work")
        store.add("gen-1", "focus")
        store.add("gen-2", "gardening")
        val json = store.toJson()

        val restored = DigestKeywords()
        assertTrue(restored.load(json))
        assertEquals(listOf("deep work", "focus"), restored.of("gen-1"))
        assertEquals(listOf("gardening"), restored.of("gen-2"))
    }

    @Test
    fun loadReplacesExistingContentsAndSkipsEmptyArrays() {
        val store = DigestKeywords()
        store.add("old", "x")

        assertTrue(store.load("""{"gen-1":["focus"],"gen-empty":[]}"""))

        assertEquals(emptyList<String>(), store.of("old"))
        assertEquals(listOf("focus"), store.of("gen-1"))
        assertEquals(emptyList<String>(), store.of("gen-empty"))
    }

    @Test
    fun loadOfCorruptTextReturnsFalseAndLeavesTheStoreEmpty() {
        val store = DigestKeywords()
        store.add("gen-1", "focus")

        assertFalse(store.load("not json"))

        assertEquals(emptyList<String>(), store.of("gen-1"))
    }
}
