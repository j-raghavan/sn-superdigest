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
 * The display name shown when a source path yields no name of its own. This is a
 * synthetic label for the UI, not content the user wrote, so [indexableText]
 * keeps it out of the index: otherwise every untitled digest would share this
 * phrase, cluster together, and the theme would be labelled "Untitled Digest".
 */
const val UNTITLED_DIGEST = "Untitled Digest"

/**
 * The display name for a source path: the final path segment with its extension
 * removed, or [UNTITLED_DIGEST] when the path yields nothing (it ends in a
 * slash, or is empty). The full path stays in [Provenance.path], so this only
 * affects how digests are grouped and labelled, never what is preserved. A name
 * with interior dots keeps them; only the last extension is dropped.
 */
fun documentNameFromPath(path: String): String {
    val base = path.substringAfterLast('/')
    val name = base.substringBeforeLast('.', base)
    return name.ifEmpty { UNTITLED_DIGEST }
}

/**
 * The text a digest is indexed and compared by: its captured content, its
 * comment and its source document name. Shared by the search index and the
 * similarity model so the two always tokenize the same thing. The
 * [UNTITLED_DIGEST] placeholder is excluded, because it is a display label the
 * plugin invents, not text from the source; indexing it would make every
 * untitled digest look alike and pollute theme names.
 */
internal fun Digest.indexableText(): String {
    val name = if (provenance.documentName == UNTITLED_DIGEST) "" else provenance.documentName
    return "$text $comment $name"
}
