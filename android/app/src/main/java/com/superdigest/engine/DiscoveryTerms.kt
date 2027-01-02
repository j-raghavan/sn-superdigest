package com.superdigest.engine

/**
 * The words a digest is compared, grouped and named by: its words minus the filler of
 * the language it is written in. Without this a French collection groups and names its
 * themes by "de la" and "que". Only discovery reads these; search keeps using
 * [Tokenizer], so its results do not change.
 *
 * The language is read per passage from the filler it contains, because one combined
 * list would drop real words ("pour" is filler in French, a verb in English; "but" is
 * the reverse). A passage that does not clearly read as another language is treated as
 * [Tokenizer] does, as English. The reading is deliberately cautious:
 *
 *  - Only filler that is not also an English word or acronym counts as a sign of a
 *    language, and the signs have to outnumber the English filler.
 *  - Two different signs are needed. A single one ("Mémoire de travail") is believed
 *    only when the collection is already known to hold that language, so a stray name or
 *    acronym in an English title never costs it a word.
 *  - Related languages share signs: "de la" is French and Spanish. The language the
 *    collection uses most wins, then the one with more filler in the passage. On an
 *    exact tie only the words that are filler in every tied language are dropped.
 *
 * [collection] is the text of every digest, which those last two rules are read from.
 */
internal class DiscoveryTerms(
    collection: List<String>,
) {
    private val passages: Map<FillerWords, Int> = countPassages(collection)
    private val established: Set<FillerWords> =
        passages.filterValues { it >= SURE && it * ESTABLISHED_SHARE >= collection.size }.keys

    fun of(text: String): List<String> {
        val words = Tokenizer.words(text)
        val filler = fillerIn(words.toSet())
        return words.filterNot { it in filler }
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

    private fun fillerIn(words: Set<String>): Set<String> {
        val readings = readings(words).filter { it.signs >= SURE || it.language in established }
        val strength = compareBy<Reading>({ it.signs }, { passages[it.language] ?: 0 }, { it.filler })
        val best = readings.maxWithOrNull(strength) ?: return Tokenizer.STOP_WORDS
        val tied = readings.filter { strength.compare(it, best) == 0 }.map { it.language }
        // English filler goes too, for a title quoted in English, except where the word
        // means something in the passage's own language.
        val english = Tokenizer.STOP_WORDS - tied.flatMap { it.meaningful }.toSet()
        return english + tied.map { it.all }.reduce { shared, filler -> shared intersect filler }
    }

    private companion object {
        const val SURE = 2

        // A language is established once one passage in this many reads as it.
        const val ESTABLISHED_SHARE = 10

        // How many passages surely read as each language, and as no other.
        fun countPassages(collection: List<String>): Map<FillerWords, Int> =
            collection
                .mapNotNull { text ->
                    val sure = readings(Tokenizer.words(text).toSet()).filter { it.signs >= SURE }
                    val most = sure.maxOfOrNull { it.signs }
                    sure.singleOrNull { it.signs == most }?.language
                }.groupingBy { it }
                .eachCount()

        // The languages [words] could be in, by how strongly they read as each.
        fun readings(words: Set<String>): List<Reading> {
            val english = words.filter { it in Tokenizer.STOP_WORDS }
            return FillerWords.entries.mapNotNull { language ->
                val signs = words.count { it in language.telling }
                val (shared, against) = english.partition { it in language.all }
                // Filler shared with English ("was", "in") leaves one sign unconvincing.
                val needed = if (shared.isEmpty()) 1 else SURE
                if (signs < needed || signs <= against.count { it !in language.meaningful }) {
                    null
                } else {
                    Reading(language, signs, words.count { it in language.all })
                }
            }
        }
    }
}
