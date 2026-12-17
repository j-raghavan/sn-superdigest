package com.superdigest.engine

/**
 * Where a digest was captured from, taken from `sourceType` in the backup's
 * knowledge.json. The numeric codes are the device's; [UNKNOWN] keeps an
 * unrecognized code from being dropped so provenance survives a firmware that
 * adds a new source.
 */
enum class SourceType(
    val code: Int,
) {
    DOCUMENT(1),
    NOTE(2),
    PASTEBOARD(3),
    MANUAL(4),
    UNKNOWN(0),
    ;

    companion object {
        fun fromCode(code: Int): SourceType = entries.firstOrNull { it.code == code } ?: UNKNOWN
    }
}

/**
 * The origin of a digest, preserved whole so the UI can always jump back to the
 * source. [path] is the full source path as the backup recorded it; [page] is
 * set when the source has pages; [documentName] is the display name derived from
 * the path.
 */
data class Provenance(
    val type: SourceType,
    val path: String,
    val page: String?,
    val documentName: String,
)

/**
 * A single normalized digest: the captured text and comment plus its
 * provenance. [id] is the backup's stable per-digest key (its
 * knowledgeBaseUniqueAttribute), with the creation time as a fallback when that
 * is blank. Times are epoch milliseconds. Everything downstream reads this
 * record, never the backup's own shape.
 */
data class Digest(
    val id: String,
    val text: String,
    val comment: String,
    val provenance: Provenance,
    val createdAt: Long,
    val modifiedAt: Long,
    val hasHandwriting: Boolean,
)

/**
 * The display name for a source path: the final path segment with its extension
 * removed, or "Untitled Digest" when the path yields nothing (it ends in a
 * slash, or is empty). The full path stays in [Provenance.path], so this only
 * affects how digests are grouped and labelled, never what is preserved. A name
 * with interior dots keeps them; only the last extension is dropped.
 */
fun documentNameFromPath(path: String): String {
    val base = path.substringAfterLast('/')
    val name = base.substringBeforeLast('.', base)
    return name.ifEmpty { "Untitled Digest" }
}

/**
 * The text a digest is indexed and compared by: its captured content, its
 * comment and its source document name. Shared by the search index and the
 * similarity model so the two always tokenize the same thing.
 */
internal fun Digest.indexableText(): String = "$text $comment ${provenance.documentName}"
