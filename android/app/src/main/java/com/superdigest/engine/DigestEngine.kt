package com.superdigest.engine

/**
 * The on-device engine that holds the imported digests and answers queries over
 * them. v0.1 starts empty; import lands here, and search, related-digests and
 * clustering build on top in later milestones. Kept free of Android and React
 * Native types so it runs fast, is unit-tested as plain Kotlin, and is reused
 * from the RN bridge.
 *
 * Digests are held in memory and indexed in a pure-Kotlin in-memory index
 * (docs/adr/0004); [importBackup] rebuilds the index and similarity model, and
 * [status], [all], [search] and [related] read from them.
 */
class DigestEngine {
    private val importer = BackupImporter()
    private var digests: List<Digest> = emptyList()
    private var index: DigestIndex = DigestIndex(emptyList())
    private var similarity: DigestSimilarity = DigestSimilarity(emptyList())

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
        similarity = DigestSimilarity(digests)
        return digests.size
    }

    /** The digests currently held, in import order. */
    fun all(): List<Digest> = digests

    /** Full-text search over the imported digests, best matches first. */
    fun search(
        query: String,
        limit: Int = DigestIndex.DEFAULT_LIMIT,
    ): List<SearchResult> = index.search(query, limit)

    /** The digests most similar to [digest], best first (its nearest neighbours). */
    fun related(
        digest: Digest,
        limit: Int = DigestSimilarity.DEFAULT_LIMIT,
    ): List<Neighbour> = similarity.related(digest, limit)

    /** Groups of near-duplicate digests, so repeats are shown together, not as separate links. */
    fun duplicates(threshold: Double = NearDuplicateFinder.DEFAULT_THRESHOLD): List<DuplicateGroup> =
        NearDuplicateFinder(digests, similarity, threshold).groups()

    /** The imported digests clustered into themes, each labelled by its top keywords. */
    fun clusters(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): List<Cluster> =
        DigestClusterer(digests, similarity, edgeThreshold).cluster()

    /** The imported digests as JSON (the normalized model), for the user to keep. */
    fun exportJson(): String = DigestExporter.toJson(digests)

    /** The imported digests as readable Markdown, grouped by source document. */
    fun exportMarkdown(): String = DigestExporter.toMarkdown(digests)

    companion object {
        /** Bumped when the on-device index layout changes. */
        const val SCHEMA_VERSION = 1
    }
}
