package com.superdigest.engine

/**
 * The on-device engine that holds the imported digests and answers queries over
 * them. v0.1 starts empty; import lands here, and search, related-digests and
 * clustering build on top in later milestones. Kept free of Android and React
 * Native types so it runs fast, is unit-tested as plain Kotlin, and is reused
 * from the RN bridge.
 *
 * Digests are held in memory for now; the SQLite/FTS index (#6) replaces the
 * backing store behind [importBackup], [status] and [all] without changing
 * them.
 */
class DigestEngine {
    private val importer = BackupImporter()
    private var digests: List<Digest> = emptyList()
    private var index: DigestIndex = DigestIndex(emptyList())

    /** A point-in-time summary of what the engine holds, for the UI's status line. */
    data class Status(
        val version: Int,
        val digestCount: Int,
    )

    fun status(): Status = Status(version = SCHEMA_VERSION, digestCount = digests.size)

    /**
     * Parse a Digest backup (`.snbak` bytes) and make its digests the engine's
     * current set, returning how many were imported. Throws
     * [BackupFormatException] when the backup holds no digest data.
     */
    fun importBackup(backup: ByteArray): Int {
        digests = importer.import(backup)
        index = DigestIndex(digests)
        return digests.size
    }

    /** The digests currently held, in import order. */
    fun all(): List<Digest> = digests

    /** Full-text search over the imported digests, best matches first. */
    fun search(
        query: String,
        limit: Int = DigestIndex.DEFAULT_LIMIT,
    ): List<SearchResult> = index.search(query, limit)

    /** The imported digests as JSON (the normalized model), for the user to keep. */
    fun exportJson(): String = DigestExporter.toJson(digests)

    /** The imported digests as readable Markdown, grouped by source document. */
    fun exportMarkdown(): String = DigestExporter.toMarkdown(digests)

    companion object {
        /** Bumped when the on-device index layout changes. */
        const val SCHEMA_VERSION = 1
    }
}
