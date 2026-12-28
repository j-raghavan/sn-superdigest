package com.superdigest.engine

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.ByteArrayInputStream
import java.nio.ByteBuffer
import java.security.MessageDigest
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
        id = knowledgeBaseUniqueAttribute.ifEmpty { syntheticId() },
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

/** Hex characters kept from the fallback id hash: 128 bits, far past any collision risk. */
private const val ID_HASH_HEX_LENGTH = 32

/**
 * A stable id for a digest whose backup carries no knowledgeBaseUniqueAttribute.
 * The device's own key is always preferred; this only stands in for entries that
 * lack one (older exports, some manual notes). The previous fallback, the
 * creationTime alone, collided: two such digests captured in the same
 * millisecond shared an id, and every entry with no creationTime collapsed onto
 * "0". This hashes the entry's identity instead, each field length-prefixed like
 * DigestEngine's content fingerprint so no field can bleed into the next.
 *
 * Only fields an edit does not touch go into the hash: the content, when it was
 * created, and where it came from (source type, path and page). The comment, the
 * handwriting mark and the last-modified time are deliberately left out, because a key-less
 * digest's id has to survive the user editing its comment or the store bumping
 * its modification time; folding those in would re-id the digest on every edit
 * and drop any link made on it. Content and creation time still separate two
 * distinct digests; only entries identical in all of these coincide, and the
 * engine collapses those to one on load. The "gen-" prefix keeps these clear of
 * the device key's namespace.
 */
private fun KnowledgeEntry.syntheticId(): String {
    val sha = MessageDigest.getInstance("SHA-256")

    fun put(value: String) {
        val bytes = value.toByteArray(Charsets.UTF_8)
        sha.update(ByteBuffer.allocate(Int.SIZE_BYTES).putInt(bytes.size).array())
        sha.update(bytes)
    }

    fun putNullable(value: String?) {
        // A presence byte, so a null field and a field holding only the byte we would
        // otherwise substitute never hash alike; length-prefixing alone cannot tell
        // "null" from a string that happens to equal the placeholder.
        if (value == null) {
            sha.update(0.toByte())
        } else {
            sha.update(1.toByte())
            put(value)
        }
    }
    put(content)
    put(creationTime.toString())
    put(sourceType.toString())
    put(sourcePath)
    putNullable(sourcePage)
    val hex = sha.digest().joinToString("") { "%02x".format(it.toInt() and 0xff) }
    return "gen-${hex.take(ID_HASH_HEX_LENGTH)}"
}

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
