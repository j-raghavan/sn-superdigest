package com.superdigest.engine

/** A set of digests that are near-duplicates of one another (always two or more). */
data class DuplicateGroup(
    val members: List<Digest>,
)

/**
 * Groups near-duplicate digests so repeats are shown together rather than as
 * separate relationships. Two digests are duplicates when their normalized
 * token sequence is identical (an exact repeat, whatever the spacing or case)
 * or when their tf-idf cosine similarity is at least [threshold] (a reworded
 * repeat). A group is a connected component of that relation with two or more
 * members, so a chain of repeats collapses into one group. Pure Kotlin,
 * unit-tested on the JVM.
 */
class NearDuplicateFinder(
    private val digests: List<Digest>,
    private val similarity: DigestSimilarity,
    private val threshold: Double = DEFAULT_THRESHOLD,
) {
    fun groups(): List<DuplicateGroup> {
        val normalized = digests.map { Tokenizer.tokenize(it.discoveryText()) }
        val parent = IntArray(digests.size) { it }
        for (i in digests.indices) {
            for (j in i + 1 until digests.size) {
                if (areDuplicates(i, j, normalized)) union(parent, i, j)
            }
        }
        return collectGroups(parent)
    }

    private fun areDuplicates(
        i: Int,
        j: Int,
        normalized: List<List<String>>,
    ): Boolean =
        normalized[i].isNotEmpty() &&
            (normalized[i] == normalized[j] || similarity.similarity(digests[i], digests[j]) >= threshold)

    private fun collectGroups(parent: IntArray): List<DuplicateGroup> {
        val byRoot = LinkedHashMap<Int, MutableList<Digest>>()
        for (i in digests.indices) {
            byRoot.getOrPut(find(parent, i)) { mutableListOf() }.add(digests[i])
        }
        return byRoot.values.filter { it.size >= MIN_GROUP }.map { DuplicateGroup(it) }
    }

    private fun union(
        parent: IntArray,
        a: Int,
        b: Int,
    ) {
        val rootA = find(parent, a)
        val rootB = find(parent, b)
        if (rootA != rootB) parent[rootB] = rootA
    }

    private fun find(
        parent: IntArray,
        node: Int,
    ): Int {
        var root = node
        while (parent[root] != root) root = parent[root]
        var current = node
        while (parent[current] != current) {
            val next = parent[current]
            parent[current] = root
            current = next
        }
        return root
    }

    companion object {
        const val DEFAULT_THRESHOLD = 0.9
        private const val MIN_GROUP = 2
    }
}
