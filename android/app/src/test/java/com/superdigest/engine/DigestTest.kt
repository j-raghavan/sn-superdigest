package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DigestTest {
    @Test
    fun mapsEachKnownSourceCodeToItsType() {
        assertEquals(SourceType.DOCUMENT, SourceType.fromCode(1))
        assertEquals(SourceType.NOTE, SourceType.fromCode(2))
        assertEquals(SourceType.PASTEBOARD, SourceType.fromCode(3))
        assertEquals(SourceType.MANUAL, SourceType.fromCode(4))
    }

    @Test
    fun mapsZeroAndUnrecognizedCodesToUnknown() {
        assertEquals(SourceType.UNKNOWN, SourceType.fromCode(0))
        assertEquals(SourceType.UNKNOWN, SourceType.fromCode(99))
    }

    @Test
    fun derivesDocumentNameFromThePathBasename() {
        assertEquals(
            "The Pragmatic Programmer",
            documentNameFromPath("Document/EXPORT/The Pragmatic Programmer.pdf"),
        )
        assertEquals("ideas", documentNameFromPath("Note/ideas.note"))
    }

    @Test
    fun keepsInteriorDotsAndDropsOnlyTheLastExtension() {
        assertEquals(
            "Chapter 3.2 Notes",
            documentNameFromPath("a/b/Chapter 3.2 Notes.pdf"),
        )
    }

    @Test
    fun handlesPathsWithNoSlashOrNoExtension() {
        assertEquals("notes", documentNameFromPath("notes"))
    }

    @Test
    fun fallsBackToUntitledWhenThePathYieldsNoName() {
        assertEquals("Untitled Digest", documentNameFromPath(""))
        assertEquals("Untitled Digest", documentNameFromPath("Document/"))
    }

    @Test
    fun searchTextOmitsTheUntitledPlaceholderSoUntitledDigestsDoNotLookAlike() {
        val untitled =
            Digest(
                id = "kb-1",
                text = "a sketch",
                comment = "",
                provenance =
                    Provenance(
                        type = SourceType.NOTE,
                        path = "Note/",
                        page = null,
                        documentName = UNTITLED_DIGEST,
                    ),
                createdAt = 0L,
                modifiedAt = 0L,
                hasHandwriting = true,
            )
        val searched = untitled.searchText()
        assertEquals("a sketch", searched.trim())
        assertFalse(searched.lowercase().contains("untitled"))
        assertFalse(searched.lowercase().contains("digest"))
    }

    @Test
    fun searchTextKeepsTheDocumentNameButDiscoveryTextDropsIt() {
        val named =
            Digest(
                id = "kb-2",
                text = "a passage",
                comment = "note",
                provenance =
                    Provenance(
                        type = SourceType.DOCUMENT,
                        path = "Document/Clean Code.pdf",
                        page = "3",
                        documentName = "Clean Code",
                    ),
                createdAt = 0L,
                modifiedAt = 0L,
                hasHandwriting = false,
            )
        assertEquals("a passage note Clean Code", named.searchText())
        assertEquals("a passage note", named.discoveryText())
    }

    @Test
    fun preservesProvenanceAndFieldsOnADigest() {
        val digest =
            Digest(
                id = "kb-42",
                text = "A passage worth keeping.",
                comment = "why it matters",
                provenance =
                    Provenance(
                        type = SourceType.DOCUMENT,
                        path = "Document/EXPORT/Book.pdf",
                        page = "17",
                        documentName = "Book",
                    ),
                createdAt = 1_700_000_000_000L,
                modifiedAt = 1_700_000_500_000L,
                hasHandwriting = false,
            )

        assertEquals("kb-42", digest.id)
        assertEquals("A passage worth keeping.", digest.text)
        assertEquals(SourceType.DOCUMENT, digest.provenance.type)
        assertEquals("Document/EXPORT/Book.pdf", digest.provenance.path)
        assertEquals("17", digest.provenance.page)
        assertEquals("Book", digest.provenance.documentName)
        assertEquals(1_700_000_000_000L, digest.createdAt)
        assertFalse(digest.hasHandwriting)
    }

    @Test
    fun allowsAnAbsentSourcePage() {
        val provenance =
            Provenance(
                type = SourceType.MANUAL,
                path = "manual-entry",
                page = null,
                documentName = "manual-entry",
            )
        assertNull(provenance.page)
        assertTrue(provenance.type == SourceType.MANUAL)
    }
}
