package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class BackupImporterTest {
    private val importer = BackupImporter()

    private fun snbak(vararg entries: Pair<String, ByteArray>): ByteArray {
        val out = ByteArrayOutputStream()
        ZipOutputStream(out).use { zip ->
            for ((name, bytes) in entries) {
                zip.putNextEntry(ZipEntry(name))
                if (bytes.isNotEmpty()) zip.write(bytes)
                zip.closeEntry()
            }
        }
        return out.toByteArray()
    }

    private fun json(text: String): ByteArray = text.toByteArray(Charsets.UTF_8)

    @Test
    fun importsAWellFormedBackup() {
        val backup =
            snbak(
                "DIGEST/knowledge.json" to
                    json(
                        """
                        [
                          {
                            "id": 1,
                            "content": "A passage worth keeping.",
                            "commentStr": "why it matters",
                            "knowledgeBaseUniqueAttribute": "kb-1",
                            "sourceType": 1,
                            "sourcePath": "Document/EXPORT/Book.pdf",
                            "sourcePage": "17",
                            "creationTime": 1700000000000,
                            "lastModifiedTime": 1700000500000,
                            "commentHandwriteName": "abc.mark"
                          },
                          {
                            "content": "A manual note.",
                            "commentStr": "",
                            "knowledgeBaseUniqueAttribute": "kb-2",
                            "sourceType": 4,
                            "sourcePath": "manual-entry",
                            "sourcePage": null,
                            "creationTime": 1700000600000,
                            "lastModifiedTime": 1700000600000,
                            "commentHandwriteName": null
                          }
                        ]
                        """.trimIndent(),
                    ),
            )

        val digests = importer.import(backup)

        assertEquals(2, digests.size)

        val first = digests[0]
        assertEquals("kb-1", first.id)
        assertEquals("A passage worth keeping.", first.text)
        assertEquals("why it matters", first.comment)
        assertEquals(SourceType.DOCUMENT, first.provenance.type)
        assertEquals("Document/EXPORT/Book.pdf", first.provenance.path)
        assertEquals("17", first.provenance.page)
        assertEquals("Book", first.provenance.documentName)
        assertEquals(1700000000000L, first.createdAt)
        assertEquals(1700000500000L, first.modifiedAt)
        assertTrue(first.hasHandwriting)

        val second = digests[1]
        assertEquals("kb-2", second.id)
        assertEquals(SourceType.MANUAL, second.provenance.type)
        assertNull(second.provenance.page)
        assertEquals("manual-entry", second.provenance.documentName)
        assertFalse(second.hasHandwriting)
    }

    @Test
    fun normalizesAndRecoversTheSourcePage() {
        val backup =
            snbak(
                "DIGEST/knowledge.json" to
                    json(
                        """
                        [
                          {"content":"a","sourcePath":"Document/Book.pdf","sourcePage":"  9 "},
                          {"content":"b","sourcePath":"Document/Book.pdf","sourcePage":"   "},
                          {"content":"c","sourcePath":"Document/Book.pdf#page=42","sourcePage":null},
                          {"content":"d","sourcePath":"Document/Book.pdf?foo=1&page=7","sourcePage":""},
                          {"content":"e","sourcePath":"Document/Book.pdf","sourcePage":null}
                        ]
                        """.trimIndent(),
                    ),
            )

        val pages = importer.import(backup).map { it.provenance.page }

        // A named page is trimmed; a blank one is dropped; a page= deep link is
        // recovered from the path; a plain path keeps no page.
        assertEquals(listOf("9", null, "42", "7", null), pages)
    }

    @Test
    fun matchesKnowledgeJsonCaseInsensitivelyBySuffix() {
        val backup = snbak("Some/Nested/Path/KNOWLEDGE.JSON" to json("""[{"content":"x"}]"""))
        val digests = importer.import(backup)
        assertEquals(1, digests.size)
        assertEquals("x", digests[0].text)
    }

    @Test
    fun derivesAStableSyntheticIdWhenUniqueAttributeIsBlank() {
        val entry = """[{"content":"x","knowledgeBaseUniqueAttribute":"","creationTime":42}]"""
        val first = importer.import(snbak("knowledge.json" to json(entry)))[0].id
        val again = importer.import(snbak("knowledge.json" to json(entry)))[0].id
        // No longer the bare creation time, which collided across digests; a
        // content-derived id that is identical every time the same entry imports.
        assertTrue(first.startsWith("gen-"))
        assertEquals(first, again)
    }

    @Test
    fun distinctDigestsSharingACreationInstantGetDistinctIds() {
        // Two different highlights captured in the same millisecond, neither with
        // a device key: the old creationTime fallback gave them one id and silently
        // dropped one downstream. They must now get distinct ids.
        val backup =
            snbak(
                "knowledge.json" to
                    json(
                        """
                        [
                          {"content":"first","knowledgeBaseUniqueAttribute":"","creationTime":1700000000000},
                          {"content":"second","knowledgeBaseUniqueAttribute":"","creationTime":1700000000000}
                        ]
                        """.trimIndent(),
                    ),
            )
        val digests = importer.import(backup)
        assertEquals(2, digests.size)
        assertNotEquals(digests[0].id, digests[1].id)
    }

    @Test
    fun entriesWithNoCreationTimeDoNotCollapseOntoOneId() {
        // creationTime defaults to 0 when absent, so the old fallback mapped every
        // such entry onto "0". Distinct content must still give distinct ids.
        val backup = snbak("knowledge.json" to json("""[{"content":"a"},{"content":"b"},{"content":"c"}]"""))
        val ids = importer.import(backup).map { it.id }
        assertEquals(3, ids.toSet().size)
    }

    @Test
    fun aDifferenceInAnyFieldYieldsADifferentSyntheticId() {
        // The fallback id reflects the whole entry, so a changed comment (same
        // content and time) is a different digest, not a collision.
        fun idFor(entry: String) = importer.import(snbak("knowledge.json" to json("[$entry]")))[0].id
        val a = idFor("""{"content":"x","commentStr":"one","creationTime":9,"commentHandwriteName":"pen.mark"}""")
        val b = idFor("""{"content":"x","commentStr":"two","creationTime":9}""")
        assertNotEquals(a, b)
    }

    @Test
    fun coalescesByteIdenticalDuplicateEntries() {
        // Two identical entries with no device key are the same highlight exported
        // twice; they share a synthetic id and are kept once.
        val one = """{"content":"same","commentStr":"c","creationTime":5}"""
        val backup = snbak("knowledge.json" to json("[$one,$one]"))
        assertEquals(1, importer.import(backup).size)
    }

    @Test
    fun keepsIdsUniqueEvenIfADeviceKeyRepeats() {
        // A device key the backup repeats is treated as one item: the first wins,
        // so the ids the engine keys by stay unique.
        val backup =
            snbak(
                "knowledge.json" to
                    json(
                        """
                        [
                          {"content":"keep","knowledgeBaseUniqueAttribute":"dup"},
                          {"content":"drop","knowledgeBaseUniqueAttribute":"dup"}
                        ]
                        """.trimIndent(),
                    ),
            )
        val digests = importer.import(backup)
        assertEquals(1, digests.size)
        assertEquals("keep", digests[0].text)
    }

    @Test
    fun ignoresUnknownKeysAndFillsMissingFields() {
        val backup =
            snbak(
                "knowledge.json" to
                    json(
                        """
                        [{
                          "content": "only content",
                          "metadata": "{opaque}",
                          "handwriteMD5": "deadbeef",
                          "dataMD5": "cafe",
                          "serviceId": 9,
                          "state": 0,
                          "pendingSync": true,
                          "syncLock": false,
                          "syncState": 2
                        }]
                        """.trimIndent(),
                    ),
            )

        val digest = importer.import(backup)[0]
        assertEquals("only content", digest.text)
        assertEquals("", digest.comment)
        assertEquals(SourceType.UNKNOWN, digest.provenance.type)
        assertEquals("Untitled Digest", digest.provenance.documentName)
        assertTrue(digest.id.startsWith("gen-"))
        assertFalse(digest.hasHandwriting)
    }

    @Test
    fun skipsDirectoryEntriesAndNonKnowledgeFiles() {
        val backup =
            snbak(
                "DIGEST/" to ByteArray(0),
                "DIGEST/handwrite/abc.mark" to json("not json"),
                "DIGEST/knowledge.json" to json("""[{"content":"real"}]"""),
            )
        val digests = importer.import(backup)
        assertEquals(1, digests.size)
        assertEquals("real", digests[0].text)
    }

    @Test
    fun throwsWithEntryNamesWhenKnowledgeJsonIsMissing() {
        val backup =
            snbak(
                "DIGEST/" to ByteArray(0),
                "DIGEST/handwrite/abc.mark" to json("marked"),
            )
        val error =
            try {
                importer.import(backup)
                null
            } catch (e: BackupFormatException) {
                e
            }
        assertTrue(error != null)
        assertTrue(error!!.message!!.contains("DIGEST/handwrite/abc.mark"))
    }

    @Test
    fun returnsEmptyForAnEmptyArray() {
        val backup = snbak("knowledge.json" to json("[]"))
        assertTrue(importer.import(backup).isEmpty())
    }

    @Test
    fun mapsAnUnrecognizedSourceTypeToUnknown() {
        val backup = snbak("knowledge.json" to json("""[{"content":"x","sourceType":7}]"""))
        assertEquals(SourceType.UNKNOWN, importer.import(backup)[0].provenance.type)
    }
}
