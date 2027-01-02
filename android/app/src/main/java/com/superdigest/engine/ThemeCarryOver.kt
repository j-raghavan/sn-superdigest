package com.superdigest.engine

/** A theme as it was before a reclustering: its signature then, and its members' ids. */
internal data class SavedTheme(
    val signature: String,
    val memberIds: Set<String>,
)

/** All the themes of one clustering, and the key it was made under ([DigestEngine.clusterKey]). */
internal data class SavedThemes(
    val key: String?,
    val themes: List<SavedTheme>,
)

internal fun Cluster.saved(): SavedTheme = SavedTheme(signature(), members.mapTo(HashSet()) { it.id })

/**
 * Follows the user's themes across a reclustering. A rename, pin or merge is keyed by a
 * theme's keywords ([signature]), so when other keywords are picked for the very same
 * digests the choice would be orphaned, or land on whichever theme has those keywords
 * now. This matches themes by their digests instead.
 */
internal object ThemeCarryOver {
    /**
     * Where each signature in [before] has to move, for those that do:
     *
     *  - to the theme in [after] holding more than half of all the digests either has,
     *    which at most one theme can, even when another theme has taken the old keywords;
     *  - to null when no theme matches and the old keywords now belong to a theme the
     *    digests are not in, since leaving it would rename or pin a stranger.
     *
     * Anything else stays where it is. Clusters that share a signature are shown as one
     * theme, so they are matched as one.
     */
    fun moves(
        before: List<SavedTheme>,
        after: List<Cluster>,
    ): Map<String, String?> {
        val now = after.map { it.saved() }.joined()
        val present = now.values.flatten().toSet()
        val moves = HashMap<String, String?>()
        for ((signature, members) in before.joined()) {
            val target = now.entries.firstOrNull { sameTheme(members, it.value) }?.key
            val heir = now[signature]
            if (target != null) {
                if (target != signature) moves[signature] = target
            } else if (heir != null && members.any { it in present } && members.none { it in heir }) {
                moves[signature] = null
            }
        }
        // A theme matched to someone else's digests is not its old namesake any more.
        val claimed = moves.values.filterNotNull().toSet()
        before.map { it.signature }.filter { it in claimed && it !in moves }.forEach { moves[it] = null }
        return moves
    }

    private fun List<SavedTheme>.joined(): Map<String, Set<String>> =
        groupBy { it.signature }.mapValues { (_, parts) -> parts.flatMapTo(HashSet()) { it.memberIds } }

    private fun sameTheme(
        a: Set<String>,
        b: Set<String>,
    ): Boolean {
        val shared = a.count { it in b }
        return shared * 2 > a.size + b.size - shared
    }
}
