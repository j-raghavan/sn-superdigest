package com.superdigest.engine

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.ByteArrayInputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream

/** Raised when a backup does not contain usable digest data. */
class BackupFormatException(
    message: String,
) : Exception(message)

/**
 * The raw shape of one entry in the backup's knowledge.json, camelCase to match
 * the file exactly (see docs/digest-backup-format.md). Only the fields the
 * importer uses are declared; every other key is ignored, and each field has a
 * default so a missing one does not fail the whole import.
 */
@Serializable
internal data class KnowledgeEntry(
    val content: String = "",
    val commentStr: String = "",
    val knowledgeBaseUniqueAttribute: String = "",
    val sourceType: Int = 0,
    val sourcePath: String = "",
    val sourcePage: String? = null,
    val creationTime: Long = 0,
    val lastModifiedTime: Long = 0,
    val commentHandwriteName: String? = null,
)

/** What a single pass over the backup archive found. */
private data class BackupScan(
    val knowledgeJson: ByteArray?,
    val entryNames: List<String>,
)

/**
 * Reads a Digest backup (`.snbak`, a ZIP) and maps it to [Digest] records. Pure
 * Kotlin over the backup's bytes: the device layer reads the file and hands the
 * bytes in, so this stays JVM-unit-testable. The entry holding the digests is
 * found by a case-insensitive `knowledge.json` suffix rather than a fixed path,
 * because that path varies across firmware and between the device backup and
 * the web export; when it is absent the archive's real entry names are reported
 * so an unexpected export is diagnosable (see docs/digest-backup-format.md).
 */
class BackupImporter {
    private val json = Json { ignoreUnknownKeys = true }

    fun import(backup: ByteArray): List<Digest> {
        val scan = scanBackup(backup)
        val bytes =
            scan.knowledgeJson ?: throw BackupFormatException(
                "No knowledge.json in the backup. Entries: ${scan.entryNames.joinToString(", ")}",
            )
        val raw = json.decodeFromString<List<KnowledgeEntry>>(bytes.toString(Charsets.UTF_8))
        return raw.map { it.toDigest() }
    }

    private fun scanBackup(backup: ByteArray): BackupScan {
        val entryNames = mutableListOf<String>()
        var knowledgeJson: ByteArray? = null
        ZipInputStream(ByteArrayInputStream(backup)).use { zip ->
            var entry = zip.nextEntry
            while (entry != null) {
                val bytes = readIfKnowledge(zip, entry, entryNames)
                if (bytes != null) knowledgeJson = bytes
                zip.closeEntry()
                entry = zip.nextEntry
            }
        }
        return BackupScan(knowledgeJson, entryNames)
    }

    /** Record a non-directory entry's name, returning its bytes only for knowledge.json. */
    private fun readIfKnowledge(
        zip: ZipInputStream,
        entry: ZipEntry,
        names: MutableList<String>,
    ): ByteArray? {
        if (entry.isDirectory) return null
        names.add(entry.name)
        return if (entry.name.lowercase().endsWith("knowledge.json")) zip.readBytes() else null
    }
}

internal fun KnowledgeEntry.toDigest(): Digest =
    Digest(
        id = knowledgeBaseUniqueAttribute.ifEmpty { creationTime.toString() },
        text = content,
        comment = commentStr,
        provenance =
            Provenance(
                type = SourceType.fromCode(sourceType),
                path = sourcePath,
                page = pageOf(sourcePage, sourcePath),
                documentName = documentNameFromPath(sourcePath),
            ),
        createdAt = creationTime,
        modifiedAt = lastModifiedTime,
        hasHandwriting = !commentHandwriteName.isNullOrEmpty(),
    )

private val PAGE_IN_PATH = Regex("[#?&]page=(\\d+)", RegexOption.IGNORE_CASE)

/**
 * The digest's source page for reliable back-references: the backup's
 * [sourcePage] when it names one, otherwise a page encoded in [sourcePath] as a
 * `#page=`/`?page=` deep link, and null when neither does. A blank or
 * whitespace-only sourcePage counts as no page, so the UI opens the whole
 * document rather than page zero.
 */
private fun pageOf(
    sourcePage: String?,
    sourcePath: String,
): String? {
    val named = sourcePage?.trim()
    if (!named.isNullOrEmpty()) return named
    return PAGE_IN_PATH.find(sourcePath)?.let { it.groupValues[1] }
}
