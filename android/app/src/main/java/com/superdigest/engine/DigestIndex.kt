package com.superdigest.engine

import kotlin.math.ln

/** A digest matched by a search, with its relevance score (higher is better). */
data class SearchResult(
    val digest: Digest,
    val score: Double,
)

/**
 * In-memory full-text index over each digest's text, comment and document name.
 * Built once per import; a query is tokenized the same way as the content and
 * ranked by tf-idf, so a rarer term and a higher count both lift a digest.
 * Pure Kotlin, so it runs off the JS thread and is unit-tested on the JVM. M2
 * refines the ranking to BM25 and adds similarity on top of the same postings
 * (see docs/adr/0004-pure-kotlin-index.md).
 */
class DigestIndex(
    private val digests: List<Digest>,
) {
    // term -> (digest position in [digests] -> how often the term occurs there)
    private val postings: Map<String, Map<Int, Int>> = buildPostings()

    private fun buildPostings(): Map<String, MutableMap<Int, Int>> {
        val result = HashMap<String, MutableMap<Int, Int>>()
        digests.forEachIndexed { position, digest ->
            val text = "${digest.text} ${digest.comment} ${digest.provenance.documentName}"
            for (term in Tokenizer.tokenize(text)) {
                val counts = result.getOrPut(term) { HashMap() }
                counts[position] = (counts[position] ?: 0) + 1
            }
        }
        return result
    }

    fun search(
        query: String,
        limit: Int = DEFAULT_LIMIT,
    ): List<SearchResult> {
        val terms = Tokenizer.tokenize(query)
        if (terms.isEmpty()) return emptyList()

        val totalDocs = digests.size.toDouble()
        val scores = HashMap<Int, Double>()
        for (term in terms) {
            val plist = postings[term] ?: continue
            val idf = ln(1.0 + totalDocs / plist.size)
            for ((position, termFrequency) in plist) {
                scores[position] = (scores[position] ?: 0.0) + termFrequency * idf
            }
        }

        return scores.entries
            .sortedByDescending { it.value }
            .take(limit)
            .map { SearchResult(digests[it.key], it.value) }
    }

    companion object {
        const val DEFAULT_LIMIT = 50
    }
}
