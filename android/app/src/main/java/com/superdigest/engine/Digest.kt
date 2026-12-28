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
 * knowledgeBaseUniqueAttribute); when that is blank the importer derives a stable
 * id from the entry's content, creation time and source, chosen so editing the
 * comment or bumping the modification time does not change it. The engine gives
 * every digest a unique id on load (collapsing only exact duplicates), so
 * everything downstream can key by it.
 * Times are epoch milliseconds. Everything downstream reads this record, never
 * the backup's own shape.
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
 * The digests with a unique id each, losing no distinct record. [DigestEngine.load]
 * applies this to every set it is given, so both sources that reach it (the
 * `.snbak` importer and the live Digest provider) agree on the count and nothing
 * downstream is handed a repeated id (the id-keyed structures: [List.associateBy],
 * id lookups, the snapshot coverage check).
 *
 * An exact duplicate, a later digest equal to one already kept, is dropped: the
 * same row listed twice, or one device key repeated for identical content. But two
 * digests that share an id yet differ are both kept, the later one given a suffixed
 * id. A key-less id allows this when two annotations sit on the same passage with
 * the same creation time and source but different comments (the comment is left out
 * of the id so an edit cannot change it). Dropping one there would lose an
 * annotation from the list, search and export. The suffix is per-load, so such an
 * ambiguous pair cannot carry a stable link decision across edits, but no record is
 * lost, which is the safe trade when the source cannot tell the two apart.
 */
internal fun List<Digest>.withUniqueIds(): List<Digest> {
    val keptByBaseId = HashMap<String, MutableList<Digest>>()
    val usedIds = HashSet<String>()
    val result = mutableListOf<Digest>()
    for (digest in this) {
        val sameBaseId = keptByBaseId.getOrPut(digest.id) { mutableListOf() }
        if (digest in sameBaseId) continue // an exact duplicate: drop it
        sameBaseId.add(digest)
        var id = digest.id
        var suffix = 1
        while (id in usedIds) {
            id = "${digest.id}#$suffix"
            suffix++
        }
        usedIds.add(id)
        result.add(if (id == digest.id) digest else digest.copy(id = id))
    }
    return result
}

/**
 * The display name shown when a source path yields no name of its own. A
 * synthetic label, not text the user wrote, so it is excluded from both the
 * search and the discovery text below.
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
 * The text a digest is found by in full-text search: its captured content, its
 * comment and its source document name (so a highlight is reachable by the title
 * of the book it came from), minus the synthetic [UNTITLED_DIGEST] placeholder.
 */
internal fun Digest.searchText(): String {
    val name = if (provenance.documentName == UNTITLED_DIGEST) "" else provenance.documentName
    return "$text $comment $name"
}

/**
 * The text a digest is compared and clustered by: the user's own content and
 * comment only. The document name is deliberately left out of discovery. Several
 * unrelated highlights from one book share its filename but nothing else; indexing
 * that name would hand them the book's title as shared keywords and pull them into
 * one theme. The name stays available to search through [searchText].
 */
internal fun Digest.discoveryText(): String = "$text $comment"
