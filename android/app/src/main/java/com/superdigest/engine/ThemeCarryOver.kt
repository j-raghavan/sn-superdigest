package com.superdigest.engine

/** A theme as it was before a reclustering: its signature then, and its members' ids. */
internal data class SavedTheme(
    val signature: String,
    val memberIds: Set<String>,
)

internal fun Cluster.saved(): SavedTheme = SavedTheme(signature(), members.mapTo(HashSet()) { it.id })

/**
 * Follows the user's themes across a reclustering. A rename, pin or merge is keyed by a
 * theme's keywords ([signature]), so when better keywords are picked for the very same
 * digests the choice would be orphaned. This matches themes by members instead.
 */
internal object ThemeCarryOver {
    /**
     * Old signature to new, for each theme in [before] that is recognisably still one
     * theme in [after]: the two share more than half of all the digests either holds,
     * which at most one theme can satisfy. A signature still in use is left alone, and
     * one that several themes share (every unnamed theme has an empty one) is skipped,
     * since moving it could hand the user's choice to the wrong theme.
     */
    fun moves(
        before: List<SavedTheme>,
        after: List<Cluster>,
    ): Map<String, String> {
        val now = after.map { it.saved() }
        val live = now.mapTo(HashSet()) { it.signature }
        val targets = now.withUniqueSignatures()
        return before
            .withUniqueSignatures()
            .filter { it.signature !in live }
            .mapNotNull { old -> targets.firstOrNull { sameTheme(old, it) }?.let { old.signature to it.signature } }
            .toMap()
    }

    private fun List<SavedTheme>.withUniqueSignatures(): List<SavedTheme> =
        groupBy { it.signature }.values.mapNotNull { it.singleOrNull() }.filter { it.signature.isNotEmpty() }

    private fun sameTheme(
        a: SavedTheme,
        b: SavedTheme,
    ): Boolean {
        val shared = a.memberIds.count { it in b.memberIds }
        return shared * 2 > a.memberIds.size + b.memberIds.size - shared
    }
}
