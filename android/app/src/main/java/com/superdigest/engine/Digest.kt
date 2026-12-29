package com.superdigest.engine

import java.nio.ByteBuffer
import java.security.MessageDigest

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
 * Times are epoch milliseconds. [keywords] are the words the user added to this
 * digest themselves ([DigestKeywords]); the two data sources leave them empty and
 * the engine attaches them when it derives its working set, so they ride into
 * full-text search and are shown back on the digest. They are not part of its
 * identity (an id and the ambiguous-id hash ignore them). Everything downstream
 * reads this record, never the backup's own shape.
 */
data class Digest(
    val id: String,
    val text: String,
    val comment: String,
    val provenance: Provenance,
    val createdAt: Long,
    val modifiedAt: Long,
    val hasHandwriting: Boolean,
    val keywords: List<String> = emptyList(),
)

/**
 * The digests with a unique id each, losing no distinct record. [DigestEngine.load]
 * applies this to every set it is given, so both sources that reach it (the
 * `.snbak` importer and the live Digest provider) agree on the count and nothing
 * downstream is handed a repeated id (the id-keyed structures: [List.associateBy],
 * id lookups, the snapshot coverage check).
 *
 * An exact duplicate, a later digest equal to one already kept, is dropped: the
 * same row listed twice, or one device key repeated for identical content. When two
 * distinct digests share an id, which a key-less id allows for two annotations on
 * one passage (same content, creation time and source, different comments), neither
 * keeps the bare id: each takes a content-derived id instead. That id is derived
 * from the digest alone, not its position, so a provider reorder cannot move one
 * annotation's id, and the link saved under it, onto the other. It does change when
 * the annotation is edited, which leaves an edited ambiguous pair's decision
 * unresolved rather than silently misattributed; both annotations stay visible
 * either way.
 *
 * A base id seen shared here is recorded in [ambiguousBaseIds] and, because that set
 * persists, is treated as ambiguous on every later load too. So once a pair has
 * collided, deleting one of them does not let the survivor reclaim the bare id (it
 * stays suffixed), which would otherwise hand it a link decision saved under the
 * bare id before the collision. That decision stays unresolved instead.
 */
internal fun List<Digest>.withUniqueIds(ambiguousBaseIds: AmbiguousBaseIds): List<Digest> {
    val seen = HashSet<Digest>()
    val deduped = filter { seen.add(it) }
    val distinctPerBaseId = deduped.groupingBy { it.id }.eachCount()
    for ((baseId, count) in distinctPerBaseId) {
        if (count > 1) ambiguousBaseIds.add(baseId)
    }
    return deduped.map { digest ->
        if (distinctPerBaseId.getValue(digest.id) > 1 || digest.id in ambiguousBaseIds) {
            digest.copy(id = digest.ambiguousId())
        } else {
            digest
        }
    }
}

/**
 * A content-derived id for a digest that shares its base id with another distinct
 * digest. Hashing the whole digest (every field, length-prefixed) makes it unique
 * among the colliding pair and the same whatever order they load in, and the "#"
 * marker keeps it clear of the base id's own namespace.
 */
private fun Digest.ambiguousId(): String =
    "$id#" +
        stableHash(
            text,
            comment,
            provenance.type.name,
            provenance.path,
            provenance.page,
            provenance.documentName,
            createdAt.toString(),
            modifiedAt.toString(),
            if (hasHandwriting) "1" else "0",
        ).take(IDENTITY_HASH_HEX_LENGTH)

/** Hex characters kept from an identity hash: 128 bits, far past any collision risk. */
internal const val IDENTITY_HASH_HEX_LENGTH = 32

/**
 * A length-prefixed SHA-256 over [fields], as hex. Each field is tagged present or
 * null and, when present, its byte length precedes its bytes, so no field bleeds
 * into the next and null stays distinct from any string, an empty one included. The
 * technique DigestEngine's content fingerprint uses, shared by the places that
 * derive an id from a digest's fields.
 */
internal fun stableHash(vararg fields: String?): String {
    val sha = MessageDigest.getInstance("SHA-256")
    for (field in fields) {
        if (field == null) {
            sha.update(0.toByte())
        } else {
            sha.update(1.toByte())
            val bytes = field.toByteArray(Charsets.UTF_8)
            sha.update(ByteBuffer.allocate(Int.SIZE_BYTES).putInt(bytes.size).array())
            sha.update(bytes)
        }
    }
    return sha.digest().joinToString("") { "%02x".format(it.toInt() and 0xff) }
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
    val base = "$text $comment $name"
    // The user's own keywords join the search text, so a digest is reachable by a
    // word they attached even when it is nowhere in the passage. Appended only when
    // present, so a digest with none keeps its exact prior search text, and they
    // stay out of discoveryText, so an added keyword never reshapes the themes.
    return if (keywords.isEmpty()) base else "$base ${keywords.joinToString(" ")}"
}

/**
 * The text a digest is compared and clustered by: the user's own content and
 * comment only. The document name is deliberately left out of discovery. Several
 * unrelated highlights from one book share its filename but nothing else; indexing
 * that name would hand them the book's title as shared keywords and pull them into
 * one theme. The name stays available to search through [searchText].
 */
internal fun Digest.discoveryText(): String = "$text $comment"
