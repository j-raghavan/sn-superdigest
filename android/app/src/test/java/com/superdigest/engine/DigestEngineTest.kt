package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class DigestEngineTest {
    @Test
    fun reportsSchemaVersionAndAnEmptyIndex() {
        val status = DigestEngine().status()
        assertEquals(DigestEngine.SCHEMA_VERSION, status.version)
        assertEquals(0, status.digestCount)
    }

    @Test
    fun importingABackupHoldsItsDigestsAndUpdatesTheCount() {
        val engine = DigestEngine()
        val backup =
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"one","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"two","sourcePath":"Note/b.note","creationTime":2}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            )

        val imported = engine.importBackup(backup)

        assertEquals(2, imported)
        assertEquals(2, engine.status().digestCount)
        assertEquals(listOf("one", "two"), engine.all().map { it.text })
    }

    @Test
    fun searchesTheDigestsItImported() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"the quick brown fox","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"lazy dog sleeps","sourcePath":"Note/b.note","creationTime":2}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val results = engine.search("fox")
        assertEquals(1, results.size)
        assertEquals("the quick brown fox", results[0].digest.text)
    }

    @Test
    fun findsTheNeighboursOfADigestItImported() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening in spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val neighbours = engine.related(engine.all().first())
        assertEquals(listOf("deep work focus"), neighbours.map { it.digest.text })
    }

    @Test
    fun groupsNearDuplicateDigestsItImported() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"Deep work is valuable","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work is valuable","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening in spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val groups = engine.duplicates()
        assertEquals(1, groups.size)
        assertEquals(2, groups.first().members.size)
    }

    @Test
    fun clustersTheDigestsItImportedIntoThemes() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus concentration","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus attention","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening tomatoes soil spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val clusters = engine.clusters()
        assertEquals(2, clusters.size)
    }

    @Test
    fun importingAnEmptyBackupLeavesTheEngineEmpty() {
        val engine = DigestEngine()
        engine.importBackup(snbak("knowledge.json" to "[]".toByteArray(Charsets.UTF_8)))
        assertEquals(0, engine.status().digestCount)
        assertTrue(engine.all().isEmpty())
    }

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
}
