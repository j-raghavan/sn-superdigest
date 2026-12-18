package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * The provenance guarantee: a digest must always be able to point back to its
 * source. These tests assert that every source field survives the import, and
 * then survives the JSON export, unchanged.
 */
class ProvenancePreservationTest {
    private val richBackup =
        snbak(
            "DIGEST/knowledge.json" to
                """
                [{
                  "content": "Deep work is valuable and rare.",
                  "commentStr": "the thesis",
                  "knowledgeBaseUniqueAttribute": "kb-7",
                  "sourceType": 1,
                  "sourcePath": "Document/EXPORT/Deep Work.pdf",
                  "sourcePage": "42",
                  "creationTime": 1700000000000,
                  "lastModifiedTime": 1700000900000,
                  "commentHandwriteName": "mark-7.mark"
                }]
                """.trimIndent().toByteArray(Charsets.UTF_8),
        )

    @Test
    fun importPreservesEverySourceField() {
        val digest = BackupImporter().import(richBackup).single()

        assertEquals("kb-7", digest.id)
        assertEquals("Deep work is valuable and rare.", digest.text)
        assertEquals("the thesis", digest.comment)
        assertEquals(SourceType.DOCUMENT, digest.provenance.type)
        assertEquals("Document/EXPORT/Deep Work.pdf", digest.provenance.path)
        assertEquals("42", digest.provenance.page)
        assertEquals("Deep Work", digest.provenance.documentName)
        assertEquals(1700000000000L, digest.createdAt)
        assertEquals(1700000900000L, digest.modifiedAt)
        assertTrue(digest.hasHandwriting)
    }

    @Test
    fun exportKeepsTheProvenanceSoADigestCanJumpBack() {
        val engine = DigestEngine()
        engine.importBackup(richBackup)

        val obj =
            Json
                .parseToJsonElement(engine.export(false))
                .jsonArray
                .single()
                .jsonObject
        assertEquals("Document/EXPORT/Deep Work.pdf", obj["sourcePath"]!!.jsonPrimitive.content)
        assertEquals("42", obj["sourcePage"]!!.jsonPrimitive.content)
        assertEquals("DOCUMENT", obj["sourceType"]!!.jsonPrimitive.content)
        assertEquals("Deep Work", obj["documentName"]!!.jsonPrimitive.content)
    }

    private fun snbak(vararg entries: Pair<String, ByteArray>): ByteArray {
        val out = ByteArrayOutputStream()
        ZipOutputStream(out).use { zip ->
            for ((name, bytes) in entries) {
                zip.putNextEntry(ZipEntry(name))
                zip.write(bytes)
                zip.closeEntry()
            }
        }
        return out.toByteArray()
    }
}
