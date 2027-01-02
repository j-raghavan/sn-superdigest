package com.superdigest.engine

import java.util.IdentityHashMap
import kotlin.math.ln
import kotlin.math.sqrt

/**
 * A digest paired with how similar it is to a reference digest (0..1, higher is
 * more alike) and the terms the two share, so the UI can say why they are related.
 */
data class Neighbour(
    val digest: Digest,
    val similarity: Double,
    val sharedTerms: List<String>,
    val approved: Boolean = false,
    val connectionType: String? = null,
)

/**
 * Lexical similarity between digests. Each digest becomes a tf-idf vector over
 * its discovery tokens ([Digest.discoveryText], the content and comment, without
 * the source document name), and similarity is the
 * cosine between two vectors, so digests that share rarer words score higher
 * than ones that only share common words. Built once per import; [related]
 * ranks a digest's nearest neighbours. Pure Kotlin, unit-tested on the JVM, it
 * is the base for Related Digests, near-duplicate detection and clustering
 * (see docs/adr/0004-pure-kotlin-index.md).
 *
 * Small, cohesive methods for building the model (vectors, norms, identity and
 * inverted indices) and querying it (cosine, candidates, shared terms, lookups),
 * so its function count is by design.
 */
@Suppress("TooManyFunctions")
class DigestSimilarity(
    private val digests: List<Digest>,
) {
    /** How this collection's text is split into the words that matter to it. */
    internal val terms = DiscoveryTerms(digests.map { it.discoveryText() })

    private val vectors: List<Map<String, Double>> = buildVectors()
    private val norms: List<Double> = vectors.map { vector -> sqrt(vector.values.sumOf { it * it }) }

    // A digest's index by object identity (falling back to its id), so resolving a
    // digest to its position is O(1) rather than a linear scan on every lookup;
    // that linear scan, multiplied across the clusterer's pairwise use, was the
    // cube in the old cost.
    private val indexByIdentity: Map<Digest, Int> = buildIdentityIndex()

    // term -> the indices of the digests whose vector holds it. Two digests can
    // only have a non-zero cosine when they share a term, so this inverted index
    // yields a digest's every possible neighbour without scanning the whole set,
    // which is what lets clustering stay near-linear instead of O(n^2).
    private val postings: Map<String, List<Int>> = buildPostings()

    // Terms so common across the collection that sharing one says nothing specific:
    // a term in the majority of digests links a digest to half the collection, which
    // is the connection noise the review flagged (generic words like "data" or a
    // document name like "engineering" that rides on every passage from one source).
    // postings[term].size is the term's document frequency. This narrows which shared
    // terms justify a connection; it does not touch the Tokenizer, so these words stay
    // fully searchable, and it is off for a small collection where "majority" is not
    // yet meaningful.
    private val genericTerms: Set<String> =
        if (digests.size < GENERIC_MIN_CORPUS) {
            emptySet()
        } else {
            postings.filterValues { it.size * 2 > digests.size }.keys
        }

    private val fillerIsListed: Boolean by lazy {
        terms.fillerShare(digests.map { it.discoveryText() }) >= LISTED_FILLER_SHARE
    }

    private fun buildIdentityIndex(): Map<Digest, Int> {
        val map = IdentityHashMap<Digest, Int>(digests.size)
        digests.forEachIndexed { index, digest -> map.putIfAbsent(digest, index) }
        return map
    }

    private fun buildPostings(): Map<String, List<Int>> {
        val postings = HashMap<String, MutableList<Int>>()
        vectors.forEachIndexed { index, vector ->
            for (term in vector.keys) {
                postings.getOrPut(term) { mutableListOf() }.add(index)
            }
        }
        return postings
    }

    /** The indices that share at least one term with [index] (its only possible non-zero peers), excluding it. */
    internal fun candidateIndices(index: Int): Set<Int> {
        val candidates = LinkedHashSet<Int>()
        for (term in vectors[index].keys) {
            // Every term in a digest's vector was added to the postings, so this is
            // always present; getValue keeps that an invariant rather than a branch.
            for (other in postings.getValue(term)) {
                if (other != index) candidates.add(other)
            }
        }
        return candidates
    }

    /** The cosine similarity between the digests at positions [a] and [b]. */
    internal fun cosineAt(
        a: Int,
        b: Int,
    ): Double = cosine(a, b)

    private fun buildVectors(): List<Map<String, Double>> {
        val totalDocs = digests.size.toDouble()
        val documentFrequency = HashMap<String, Int>()
        val termCounts =
            digests.map { digest ->
                val counts = HashMap<String, Int>()
                for (term in terms.of(digest.discoveryText())) {
                    counts[term] = (counts[term] ?: 0) + 1
                }
                for (term in counts.keys) {
                    documentFrequency[term] = (documentFrequency[term] ?: 0) + 1
                }
                counts
            }
        return termCounts.map { counts ->
            val vector = HashMap<String, Double>()
            for ((term, termFrequency) in counts) {
                val idf = ln(1.0 + totalDocs / documentFrequency.getValue(term))
                vector[term] = termFrequency * idf
            }
            vector
        }
    }

    /**
     * The generic terms that are just as common outside [members], so they cannot say
     * what sets that theme apart. A backstop for a collection in a language with no
     * filler list, where "się" or "och" would otherwise win on sheer frequency. Empty
     * when the collection's language has one: its filler is already gone, and a frequent
     * word is a real one. A term frequent only because the theme itself is most
     * of the collection is not one of them: in a collection about a single subject, the
     * subject's own word still belongs in the name.
     */
    internal fun commonBeyond(members: List<Digest>): Set<String> {
        val inside = members.mapTo(HashSet()) { positionOf(it) }
        val outside = digests.size - inside.size
        if (outside < GENERIC_MIN_CORPUS || fillerIsListed) return emptySet()
        return genericTerms.filterTo(HashSet()) { term ->
            postings.getValue(term).count { it !in inside } * 2 > outside
        }
    }

    /**
     * The digests most similar to [digest], best first, excluding it, anything with
     * no overlap, and anything whose only overlap is generic, corpus-wide terms (so
     * a suggestion rests on something the two passages specifically share, not words
     * half the collection uses).
     */
    fun related(
        digest: Digest,
        limit: Int = DEFAULT_LIMIT,
    ): List<Neighbour> {
        val target = positionOf(digest)
        if (target < 0 || norms[target] == 0.0) return emptyList()
        // Only the candidates share a term with the target, so each scores strictly
        // above zero (a shared term gives a positive dot product). Sorting them by
        // index keeps the tie order the old full scan produced. A candidate is kept
        // only when it shares a non-generic term, so sharedTerms (which drops the
        // generic ones) is the gate, computed once per candidate.
        return candidateIndices(target)
            .sorted()
            .asSequence()
            .map { Neighbour(digests[it], cosine(target, it), sharedTerms(target, it)) }
            .filter { it.sharedTerms.isNotEmpty() }
            .sortedByDescending { it.similarity }
            .take(limit)
            .toList()
    }

    /** The neighbour relation from [from] to [to], or null when either digest is unknown. */
    fun neighbourOf(
        from: Digest,
        to: Digest,
    ): Neighbour? {
        val a = positionOf(from)
        val b = positionOf(to)
        return if (a < 0 || b < 0) null else Neighbour(to, cosine(a, b), sharedTerms(a, b))
    }

    /** The cosine similarity between two digests (0 when either is unknown or has no tokens). */
    fun similarity(
        first: Digest,
        second: Digest,
    ): Double {
        val a = positionOf(first)
        val b = positionOf(second)
        return if (a < 0 || b < 0) 0.0 else cosine(a, b)
    }

    /** The tf-idf term weights for a digest, so clustering can reuse the same vectors (empty when unknown). */
    internal fun weightedTerms(digest: Digest): Map<String, Double> {
        val position = positionOf(digest)
        return if (position < 0) emptyMap() else vectors[position]
    }

    /**
     * The tf-idf weights for a digest scaled to unit L2 length (empty when the
     * digest is unknown or has no tokens). The clusterer sums these across a
     * theme's members to pick its representative exactly: the sum of a member's
     * cosine similarities to the whole theme equals the dot product of its unit
     * vector with the sum of the members' unit vectors, so one accumulation and
     * one scoring pass replace the old pairwise O(members^2) scan.
     */
    internal fun unitWeightedTerms(digest: Digest): Map<String, Double> {
        val position = positionOf(digest)
        val norm = if (position < 0) 0.0 else norms[position]
        return if (norm == 0.0) emptyMap() else vectors[position].mapValues { it.value / norm }
    }

    private fun positionOf(digest: Digest): Int = indexByIdentity[digest] ?: digests.indexOfFirst { it.id == digest.id }

    private fun cosine(
        a: Int,
        b: Int,
    ): Double {
        val denominator = norms[a] * norms[b]
        if (denominator == 0.0) return 0.0
        val (smaller, larger) =
            if (vectors[a].size <= vectors[b].size) vectors[a] to vectors[b] else vectors[b] to vectors[a]
        var dot = 0.0
        for ((term, weight) in smaller) {
            dot += weight * (larger[term] ?: 0.0)
        }
        return dot / denominator
    }

    private fun sharedTerms(
        a: Int,
        b: Int,
    ): List<String> {
        val first = vectors[a]
        val second = vectors[b]
        return first.keys
            .filter { it in second && it !in genericTerms }
            .sortedWith(compareByDescending<String> { first.getValue(it) + second.getValue(it) }.thenBy { it })
            .take(MAX_SHARED_TERMS)
    }

    companion object {
        const val DEFAULT_LIMIT = 10
        private const val MAX_SHARED_TERMS = 3

        // Below this many digests, no term is treated as generic: "the majority of
        // digests" is not yet a meaningful signal in a handful of passages, and
        // gating would only hide the few connections such a collection has.
        private const val GENERIC_MIN_CORPUS = 5

        // Filler is about two words in five of ordinary prose. A language with no list
        // still matches a few by chance ("to" and "na" in Polish), well below this.
        private const val LISTED_FILLER_SHARE = 0.2
    }
}
