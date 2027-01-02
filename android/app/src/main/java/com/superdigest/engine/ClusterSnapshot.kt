package com.superdigest.engine

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * Serializes the computed theme clusters so a relaunch reloads them instead of
 * recomputing, which is the dominant cost of a load. A snapshot carries a [key]
 * that encodes the schema and algorithm versions, the clustering threshold and a
 * content fingerprint of the corpus; [decode] returns the clusters only when the
 * stored key equals the current one, so a changed corpus, a tuned algorithm or a
 * different threshold rejects the stale snapshot and forces a rebuild. Members
 * are stored by id and rehydrated from the loaded digests, so the snapshot stays
 * small and can never resurrect a digest the corpus no longer holds. Corrupt or
 * mismatched text degrades to null rather than throwing, like the decision
 * stores, so a snapshot cut short by a power loss self-heals on the next write.
 */
internal object ClusterSnapshot {
    @Serializable
    private data class Snapshot(
        val key: String,
        val themes: List<ThemeRecord>,
    )

    @Serializable
    private data class ThemeRecord(
        val label: String,
        val summary: String,
        val keywords: List<String>,
        val members: List<String>,
    )

    private val json = Json { ignoreUnknownKeys = true }

    fun encode(
        key: String,
        clusters: List<Cluster>,
    ): String {
        val snapshot =
            Snapshot(
                key = key,
                themes =
                    clusters.map { cluster ->
                        ThemeRecord(
                            label = cluster.label,
                            summary = cluster.summary,
                            keywords = cluster.keywords,
                            members = cluster.members.map { it.id },
                        )
                    },
            )
        return json.encodeToString(Snapshot.serializer(), snapshot)
    }

    /**
     * The clusters in [serialized], rehydrated from [byId], when its key equals
     * [expectedKey]; null when the key differs, the text is corrupt, or a stored
     * member is no longer in the corpus (so a partial match is never served).
     */
    fun decode(
        serialized: String,
        expectedKey: String,
        byId: Map<String, Digest>,
    ): List<Cluster>? {
        val snapshot = parse(serialized)
        return if (snapshot == null || snapshot.key != expectedKey) null else rehydrate(snapshot.themes, byId)
    }

    /**
     * The themes in [serialized] whatever its key, by signature and member id only, so
     * the user's choices can be followed into the themes that replace them
     * ([ThemeCarryOver]), and the key they were saved under. Null when the text is corrupt.
     */
    fun savedThemes(serialized: String): SavedThemes? =
        parse(serialized)?.let { snapshot ->
            SavedThemes(
                snapshot.key,
                snapshot.themes.map { SavedTheme(it.keywords.joinToString("\u0000"), it.members.toSet()) },
            )
        }

    private fun parse(serialized: String): Snapshot? =
        try {
            json.decodeFromString(Snapshot.serializer(), serialized)
        } catch (ignored: IllegalArgumentException) {
            null
        }

    private fun rehydrate(
        themes: List<ThemeRecord>,
        byId: Map<String, Digest>,
    ): List<Cluster>? {
        val clusters = mutableListOf<Cluster>()
        for (theme in themes) {
            val members = theme.members.mapNotNull { byId[it] }
            if (members.size != theme.members.size) return null
            clusters.add(
                Cluster(
                    label = theme.label,
                    keywords = theme.keywords,
                    summary = theme.summary,
                    members = members,
                ),
            )
        }
        return clusters
    }
}
