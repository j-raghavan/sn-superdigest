package com.superdigest.engine

/**
 * Finds the strongest multi-word key phrase in a theme's text: a bigram or
 * trigram of content words, for a label that reads like a topic ("dimensionality
 * reduction") rather than a bag of single words ("dimensionality · clusters").
 * Phrases are counted over the stop-word-filtered token stream ([Tokenizer]), so
 * filler words between the content words do not break a phrase, and a phrase must
 * recur to count, which keeps one-off word pairs out of the label. Keywords stay
 * single words elsewhere (they key the stable theme signature); this only enriches
 * the displayed label. Pure Kotlin, unit-tested on the JVM.
 */
object KeyPhrases {
    private const val MIN_COUNT = 2
    private const val MIN_PHRASE = 2
    private const val MAX_PHRASE = 3

    /** The strongest recurring phrase across [texts], or null when none recurs. */
    fun topPhrase(texts: List<String>): String? {
        val counts = LinkedHashMap<String, Int>()
        texts.forEach { text ->
            val tokens = Tokenizer.tokenize(text)
            for (size in MIN_PHRASE..MAX_PHRASE) {
                for (start in 0..tokens.size - size) {
                    val phrase = tokens.subList(start, start + size).joinToString(" ")
                    counts[phrase] = (counts[phrase] ?: 0) + 1
                }
            }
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
