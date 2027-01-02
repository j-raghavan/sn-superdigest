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

/** What identifies a theme to the user's choices ([ThemeDecisions]): its keywords, not its name or position. */
internal fun Cluster.signature(): String = keywords.joinToString("\u0000")

/**
 * Clusters digests into themes by community detection over the similarity graph.
 * Each digest is joined to its most similar neighbours (a k-nearest-neighbour
 * graph) whose tf-idf cosine similarity clears [edgeThreshold], so short,
 * vocabulary-diverse digests still connect into a handful of real themes instead
 * of each sitting alone (an absolute threshold left almost every digest a
 * singleton). Communities are found by label propagation, which needs no target
 * cluster count. The pass is deterministic: nodes are visited in order and,
 * within a node, the neighbour community with the greatest total edge weight
 * wins, ties going to the lower-numbered community. Each cluster is labelled by
 * its highest-weighted tf-idf keywords, reusing the similarity model's own
 * vectors. Pure Kotlin, unit-tested on the JVM.
 *
 * One small method per step of the pass (graph, propagation, grouping, labelling,
 * keywords, representative, summary), so its function count is by design.
 */
@Suppress("TooManyFunctions")
class DigestClusterer(
    private val digests: List<Digest>,
    private val similarity: DigestSimilarity,
    private val edgeThreshold: Double = DEFAULT_EDGE_THRESHOLD,
    private val progress: ProgressListener? = null,
) {
    private data class Edge(
        val target: Int,
        val weight: Double,
    )

    fun cluster(): List<Cluster> {
        val neighbours = buildGraph()
        val labels = propagate(neighbours)
        val groups = groupByLabel(labels)
        return groups.mapIndexed { i, members ->
            report(ProgressPhase.LABELING, i, groups.size)
            label(members)
        }
    }

    // A k-nearest-neighbour graph: every digest links to its few most similar
    // peers (both directions), so the graph connects even when no pair clears a
    // high absolute similarity. edgeThreshold is a floor that keeps unrelated
    // digests (no shared terms, score 0) apart as their own theme.
    private fun buildGraph(): List<MutableList<Edge>> {
        val graph = List(digests.size) { mutableListOf<Edge>() }
        for (i in digests.indices) {
            report(ProgressPhase.CLUSTERING, i, digests.size)
            for (edge in nearestNeighbours(i)) {
                graph[i].add(edge)
                graph[edge.target].add(Edge(i, edge.weight))
            }
        }
        return graph
    }

    // Emit a progress update, but throttled: only on a chunk boundary or the last
    // item, so a large collection sends about [PROGRESS_STEPS] updates per phase
    // rather than one per digest, keeping the bridge from being flooded.
    private fun report(
        phase: ProgressPhase,
        done: Int,
        total: Int,
    ) {
        val listener = progress ?: return
        val step = (total / PROGRESS_STEPS).coerceAtLeast(1)
        if (done % step == 0 || done == total - 1) {
            listener.onProgress(Progress(phase, done + 1, total))
        }
    }

    // Only digests sharing a term with [node] can score above zero, and the floor
    // is never negative, so comparing [node] with just its candidates (not the
    // whole collection) yields the same edges without the O(n^2) scan. The
    // explicit tie-break on target keeps the result independent of candidate order.
    private fun nearestNeighbours(node: Int): List<Edge> =
        similarity
            .candidateIndices(node)
            .map { other -> Edge(other, similarity.cosineAt(node, other)) }
            .filter { it.weight > edgeThreshold }
            .sortedWith(compareByDescending<Edge> { it.weight }.thenBy { it.target })
            .take(NEIGHBOURS)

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
        val ranked =
            weightByTerm.entries
                .sortedWith(compareByDescending<Map.Entry<String, Double>> { it.value }.thenBy { it.key })
                .map { it.key }
        val common = similarity.commonBeyond(members)
        // Common words stay only when the theme has nothing else to be known by.
        val keywords = cleanKeywords(ranked.filterNot { it in common }).ifEmpty { cleanKeywords(ranked) }
        // The theme's name, with known acronyms kept upper-cased ("AI", not "Ai").
        // A recurring key phrase ("dimensionality reduction") reads better than
        // the top single words, so prefer one when the members share it; else fall
        // back to the top keywords. A theme whose members share no distinctive
        // terms has neither; name it "Unclassified" rather than leave it blank, so
        // the UI never forces a weak label onto digests that do not really cohere.
        val keywordLabel = keywords.take(LABEL_KEYWORDS).joinToString(" · ") { Acronyms.display(it) }
        val phrase = KeyPhrases.topPhrase(members.map { it.discoveryText() }, common, similarity.terms)
        val label =
            when {
                phrase != null -> phrase.split(" ").joinToString(" ") { Acronyms.display(it) }
                keywordLabel.isNotEmpty() -> keywordLabel
                else -> UNCLASSIFIED
            }
        return Cluster(
            label = label,
            keywords = keywords,
            summary = summarize(members),
            members = members,
        )
    }

    // The strongest, most distinctive terms for a theme's name: drop numbers and
    // near-duplicate word forms (keep "embedding", not also "embeddings"),
    // keeping the highest-weighted few in order.
    private fun cleanKeywords(ranked: List<String>): List<String> {
        val kept = mutableListOf<String>()
        val stems = mutableSetOf<String>()
        for (term in ranked) {
            if (kept.size < MAX_KEYWORDS && !term.first().isDigit() && stems.add(term.take(STEM_LENGTH))) {
                kept.add(term)
            }
        }
        return kept
    }

    // The text of the cluster's most representative digest (the one most similar
    // to the rest), trimmed, as a human summary richer than the keyword label.
    private fun summarize(members: List<Digest>): String {
        val text = representative(members).text.trim()
        return if (text.length <= SUMMARY_CHARS) text else text.take(SUMMARY_CHARS).trimEnd() + "..."
    }

    // The cluster's representative: the member whose summed cosine similarity to
    // every member (itself included, as the old pairwise scan counted it) is
    // greatest. For unit-length vectors that sum is the member's unit vector
    // dotted with the sum of the members' unit vectors, so one accumulation over
    // the members and one pass to score them compute the same representative
    // exactly, in time linear in the members' total terms rather than the former
    // O(members^2) pairwise scan. Ties keep the earliest member, as the pairwise
    // scan did (strictly-greater wins), so the chosen summary is unchanged.
    private fun representative(members: List<Digest>): Digest {
        if (members.size == 1) return members.first()
        val units = members.map { similarity.unitWeightedTerms(it) }
        val sum = HashMap<String, Double>()
        for (unit in units) {
            for ((term, weight) in unit) {
                sum[term] = (sum[term] ?: 0.0) + weight
            }
        }
        var best = members.first()
        var bestScore = -1.0
        for (index in members.indices) {
            var score = 0.0
            for ((term, weight) in units[index]) {
                score += weight * (sum[term] ?: 0.0)
            }
            if (score > bestScore) {
                bestScore = score
                best = members[index]
            }
        }
        return best
    }

    companion object {
        const val DEFAULT_EDGE_THRESHOLD = 0.0
        private const val UNCLASSIFIED = "Unclassified"
        private const val PROGRESS_STEPS = 50
        private const val NEIGHBOURS = 4
        private const val MAX_ITERATIONS = 10
        private const val MAX_KEYWORDS = 3
        private const val LABEL_KEYWORDS = 2
        private const val STEM_LENGTH = 5
        private const val SUMMARY_CHARS = 140
    }
}
