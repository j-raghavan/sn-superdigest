package com.superdigest.engine

/**
 * The words a digest is compared, grouped and named by: [Tokenizer]'s tokens, which
 * already drop English filler, minus the filler of the passage's own language. Without
 * this a French collection groups and names its themes by "de la" and "que". Only
 * discovery reads these; search keeps using [Tokenizer] alone, so its results do not
 * change.
 *
 * The language is read per passage from the filler it contains, because one combined
 * list would drop real words ("pour" is filler in French, a verb in English). The
 * reading is deliberately cautious:
 *
 *  - Only filler that is not also an English word counts as a sign of a language, and
 *    it has to outnumber the English filler. Otherwise the passage is left as it was.
 *  - One sign is enough to drop such unmistakable filler ("Mémoire de travail"), but
 *    words that double as English ones are dropped only once two signs agree, and two
 *    are needed at all when the passage has filler the language shares with English
 *    ("was", "in").
 *  - Related languages share signs: "de la" is French and Spanish. The one with more
 *    filler in the passage overall wins, and on an exact tie only the words that are
 *    filler in every tied language are dropped.
 */
internal object DiscoveryTerms {
    private const val SURE = 2

    fun of(text: String): List<String> {
        val filler = fillerIn(text)
        return Tokenizer.tokenize(text).filterNot { it in filler }
    }

    /**
     * The share of all words in [texts] that are filler some list covers. Prose in a
     * listed language sits well above a third; in any other, only chance matches count.
     */
    fun fillerShare(texts: List<String>): Double {
        val words = texts.sumOf { Tokenizer.words(it).size }
        return if (words == 0) 0.0 else 1 - texts.sumOf { of(it).size }.toDouble() / words
    }

    private data class Reading(
        val language: FillerWords,
        val signs: Int,
        val filler: Int,
    )

    private fun fillerIn(text: String): Set<String> {
        val words = Tokenizer.words(text).toSet()
        val readings = FillerWords.entries.mapNotNull { read(words, it) }
        val best = readings.maxWithOrNull(compareBy({ it.signs }, { it.filler })) ?: return emptySet()
        return readings
            .filter { it.signs == best.signs && it.filler == best.filler }
            .map { if (best.signs >= SURE) it.language.all else it.language.telling }
            .reduce { shared, filler -> shared intersect filler }
    }

    // How strongly [words] read as [language], or null when they do not.
    private fun read(
        words: Set<String>,
        language: FillerWords,
    ): Reading? {
        val signs = words.count { it in language.telling }
        val (shared, english) = words.filter { Tokenizer.isStopWord(it) }.partition { it in language.all }
        val needed = if (shared.isEmpty()) 1 else SURE
        return if (signs < needed || signs <= english.size) null else Reading(language, signs, words.count { it in language.all })
    }
}
