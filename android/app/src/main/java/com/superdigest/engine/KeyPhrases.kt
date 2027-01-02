package com.superdigest.engine

/**
 * Finds the strongest multi-word key phrase in a theme's text: a bigram or
 * trigram of content words, for a label that reads like a topic ("dimensionality
 * reduction") rather than a bag of single words ("dimensionality · clusters").
 * Phrases are counted over the filler-free token stream ([DiscoveryTerms]), so
 * filler words between the content words do not break a phrase, and a phrase must
 * recur to count, which keeps one-off word pairs out of the label. Keywords stay
 * single words elsewhere (they key the stable theme signature); this only enriches
 * the displayed label. Pure Kotlin, unit-tested on the JVM.
 */
object KeyPhrases {
    private const val MIN_COUNT = 2
    private val PHRASE_LENGTHS = listOf(2, 3)

    /**
     * The strongest recurring phrase across [texts], or null when none recurs. A phrase
     * that starts or ends on one of the [common] words is passed over: it is a fragment
     * around a word the whole collection uses, not a topic.
     */
    internal fun topPhrase(
        texts: List<String>,
        common: Set<String> = emptySet(),
        terms: DiscoveryTerms = DiscoveryTerms(texts),
    ): String? {
        val counts = LinkedHashMap<String, Int>()
        for (text in texts) {
            val tokens = terms.of(text)
            PHRASE_LENGTHS
                .flatMap { size -> tokens.windowed(size) }
                .filterNot { it.first() in common || it.last() in common }
                .map { it.joinToString(" ") }
                .forEach { phrase -> counts[phrase] = (counts[phrase] ?: 0) + 1 }
        }
        return counts.entries
            .filter { it.value >= MIN_COUNT }
            .sortedWith(
                compareByDescending<Map.Entry<String, Int>> { it.value }
                    .thenByDescending { entry -> entry.key.count { it == ' ' } }
                    .thenBy { it.key },
            ).firstOrNull()
            ?.key
    }
}
