package com.superdigest.engine

/**
 * A theme: a cluster of related digests, the keywords that label it, and a short
 * summary (the text of its most representative digest) to orient the reader.
 */
data class Cluster(
    val label: String,
    val keywords: List<String>,
    val summary: String,
    val members: List<Digest>,
)

/**
 * Clusters digests into themes by community detection over the similarity graph.
 * An edge joins two digests whose tf-idf cosine similarity is at least
 * [edgeThreshold]; communities are found by label propagation, which needs no
 * target cluster count. The pass is deterministic: nodes are visited in order
 * and, within a node, the neighbour community with the greatest total edge
 * weight wins, ties going to the lower-numbered community. Each cluster is
 * labelled by its highest-weighted tf-idf keywords, reusing the similarity
 * model's own vectors. Pure Kotlin, unit-tested on the JVM.
 */
class DigestClusterer(
    private val digests: List<Digest>,
    private val similarity: DigestSimilarity,
    private val edgeThreshold: Double = DEFAULT_EDGE_THRESHOLD,
) {
    private data class Edge(
        val target: Int,
        val weight: Double,
    )

    fun cluster(): List<Cluster> {
        val neighbours = buildGraph()
        val labels = propagate(neighbours)
        return groupByLabel(labels).map { members -> label(members) }
    }

    private fun buildGraph(): List<MutableList<Edge>> {
        val graph = List(digests.size) { mutableListOf<Edge>() }
        for (i in digests.indices) {
            for (j in i + 1 until digests.size) {
                val score = similarity.similarity(digests[i], digests[j])
                if (score >= edgeThreshold) {
                    graph[i].add(Edge(j, score))
                    graph[j].add(Edge(i, score))
                }
            }
        }
        return graph
    }

    private fun propagate(neighbours: List<List<Edge>>): IntArray {
        val community = IntArray(digests.size) { it }
        repeat(MAX_ITERATIONS) {
            for (node in digests.indices) {
                community[node] = dominantCommunity(node, neighbours[node], community)
            }
        }
        return community
    }

    private fun dominantCommunity(
        node: Int,
        neighbours: List<Edge>,
        community: IntArray,
    ): Int {
        if (neighbours.isEmpty()) return community[node]
        val weightByCommunity = HashMap<Int, Double>()
        for (edge in neighbours) {
            val key = community[edge.target]
            weightByCommunity[key] = (weightByCommunity[key] ?: 0.0) + edge.weight
        }
        return weightByCommunity.entries
            .sortedWith(compareByDescending<Map.Entry<Int, Double>> { it.value }.thenBy { it.key })
            .first()
            .key
    }

    private fun groupByLabel(community: IntArray): List<List<Digest>> {
        val byCommunity = LinkedHashMap<Int, MutableList<Digest>>()
        for (i in digests.indices) {
            byCommunity.getOrPut(community[i]) { mutableListOf() }.add(digests[i])
        }
        return byCommunity.values.toList()
    }

    private fun label(members: List<Digest>): Cluster {
        val weightByTerm = HashMap<String, Double>()
        for (member in members) {
            for ((term, weight) in similarity.weightedTerms(member)) {
                weightByTerm[term] = (weightByTerm[term] ?: 0.0) + weight
            }
        }
        val keywords =
            weightByTerm.entries
                .sortedWith(compareByDescending<Map.Entry<String, Double>> { it.value }.thenBy { it.key })
                .take(MAX_KEYWORDS)
                .map { it.key }
        return Cluster(
            label = keywords.joinToString(", "),
            keywords = keywords,
            summary = summarize(members),
            members = members,
        )
    }

    // The text of the cluster's most representative digest (the one most similar
    // to the rest), trimmed, as a human summary richer than the keyword label.
    private fun summarize(members: List<Digest>): String {
        var best = members.first()
        var bestScore = -1.0
        for (candidate in members) {
            val score = members.sumOf { similarity.similarity(candidate, it) }
            if (score > bestScore) {
                bestScore = score
                best = candidate
            }
        }
        val text = best.text.trim()
        return if (text.length <= SUMMARY_CHARS) text else text.take(SUMMARY_CHARS).trimEnd() + "..."
    }

    companion object {
        const val DEFAULT_EDGE_THRESHOLD = 0.1
        private const val MAX_ITERATIONS = 10
        private const val MAX_KEYWORDS = 3
        private const val SUMMARY_CHARS = 140
    }
}
