package com.superdigest.bridge

import android.content.ContentResolver
import android.database.Cursor
import android.net.Uri
import com.superdigest.engine.Digest
import com.superdigest.engine.KnowledgeEntry
import com.superdigest.engine.toDigest

/**
 * Reads the live Digest collection straight from the Supernote Knowledge app's
 * content provider, so SuperDigest is always current with no manual export
 * (docs/adr/0001). Device-only glue over a [Cursor]: it maps each row to the
 * same [KnowledgeEntry] the `.snbak` importer parses, then to the engine's
 * normalized [Digest], so both sources share one mapping. Excluded from the
 * coverage gate and verified on the device; the row-to-digest mapping itself is
 * unit-tested through the backup importer.
 *
 * The provider authority, the `knowledge` table columns and the live filter
 * (`state != 1`, where 1 is a deleted row) were read from the Knowledge app on
 * the device. The provider is undocumented and can change on a firmware update,
 * which is why the `.snbak` import stays as the fallback.
 */
internal object KnowledgeProvider {
    private const val AUTHORITY = "com.ratta.supernote.knowledge.provider"
    private const val LIVE_SELECTION = "state != 1"
    private const val NEWEST_FIRST = "last_modified_time DESC"
    private const val STATE_DELETED = 1

    /**
     * Query the provider for every live digest, newest first. A null cursor means
     * the provider could not answer (missing on older firmware, or the query
     * failed), which is a failure, not an empty collection: it is thrown so the
     * caller falls back to a backup rather than loading an empty list over the
     * digests already on screen. A real empty collection comes back as a valid
     * cursor with no rows and succeeds.
     */
    fun read(resolver: ContentResolver): List<Digest> {
        val uri = Uri.parse("content://$AUTHORITY/knowledge")
        val cursor =
            resolver.query(uri, null, LIVE_SELECTION, null, NEWEST_FIRST)
                ?: error("Knowledge provider returned no cursor")
        return cursor.use { toDigests(it) }
    }

    private fun toDigests(cursor: Cursor): List<Digest> {
        val digests = mutableListOf<Digest>()
        while (cursor.moveToNext()) {
            if (intOf(cursor, "state") == STATE_DELETED) continue
            digests.add(rowToEntry(cursor).toDigest())
        }
        return digests
    }

    private fun rowToEntry(cursor: Cursor): KnowledgeEntry =
        KnowledgeEntry(
            content = stringOf(cursor, "content"),
            commentStr = stringOf(cursor, "comment_str"),
            knowledgeBaseUniqueAttribute = stringOf(cursor, "knowledge_base_unique_attribute"),
            sourceType = intOf(cursor, "source_type"),
            sourcePath = stringOf(cursor, "source_path"),
            sourcePage = nullableStringOf(cursor, "source_page"),
            creationTime = longOf(cursor, "creation_time"),
            lastModifiedTime = longOf(cursor, "last_modified_time"),
            commentHandwriteName = nullableStringOf(cursor, "comment_hand_write_name"),
        )

    private fun stringOf(
        cursor: Cursor,
        name: String,
    ): String = nullableStringOf(cursor, name) ?: ""

    private fun nullableStringOf(
        cursor: Cursor,
        name: String,
    ): String? {
        val index = cursor.getColumnIndex(name)
        return if (index < 0 || cursor.isNull(index)) null else cursor.getString(index)
    }

    private fun intOf(
        cursor: Cursor,
        name: String,
    ): Int {
        val index = cursor.getColumnIndex(name)
        return if (index < 0 || cursor.isNull(index)) 0 else cursor.getInt(index)
    }

    private fun longOf(
        cursor: Cursor,
        name: String,
    ): Long {
        val index = cursor.getColumnIndex(name)
        return if (index < 0 || cursor.isNull(index)) 0L else cursor.getLong(index)
    }
}
