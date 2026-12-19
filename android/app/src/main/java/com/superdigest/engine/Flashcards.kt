package com.superdigest.engine

/** A single active-recall card: a short passage with one salient word hidden, and the word to recall. */
data class Flashcard(
    val prompt: String,
    val answer: String,
    val source: String,
)

/**
 * Builds cloze-deletion flashcards from digests for active recall. A digest can
 * be a long passage, so each card is scoped to one sentence of it: the card hides
 * the most salient word in that sentence and asks the user to recall it, keeping
 * the word's original spelling for the answer. A sentence with no salient word
 * (too short, or only stop words) makes no card. Pure Kotlin, unit-tested on the JVM.
 */
object Flashcards {
    private const val BLANK = "_____"
    private const val MAX_CONTEXT = 200
    private val SENTENCE_END = Regex("(?<=[.!?])\\s+")
    private val SURFACE_WORD = Regex("\\p{L}+")

    fun from(
        digests: List<Digest>,
        count: Int,
    ): List<Flashcard> {
        if (count <= 0) return emptyList()
        return digests.mapNotNull { cardOf(it) }.take(count)
    }

    private fun cardOf(digest: Digest): Flashcard? {
        val context = firstSentence(digest.text)
        val word = salientWord(context) ?: return null
        val windowed = windowAround(context, word)
        val prompt = blank(word).replaceFirst(windowed, BLANK).trim()
        return Flashcard(prompt, word, sourceLabel(digest))
    }

    private fun firstSentence(text: String): String = text.trim().split(SENTENCE_END, limit = 2).first()

    // The longest non-stop word in the sentence is the most distinctive to recall.
    // Candidates come from the tokenizer (stop words removed), but the surface form
    // is returned so the blank lands on the word as it is actually written.
    private fun salientWord(context: String): String? {
        val allowed = Tokenizer.tokenize(context).toSet()
        return SURFACE_WORD
            .findAll(context)
            .map { it.value }
            .filter { it.lowercase() in allowed }
            .maxByOrNull { it.length }
    }

    // Keeps the card short: the whole sentence when it already fits, otherwise a
    // window of text centred on the word to recall.
    private fun windowAround(
        sentence: String,
        word: String,
    ): String {
        val trimmed = sentence.trim()
        val match = blank(word).find(trimmed)
        return if (trimmed.length <= MAX_CONTEXT || match == null) {
            trimmed.take(MAX_CONTEXT)
        } else {
            val half = MAX_CONTEXT / 2
            val start = maxOf(0, match.range.first - half)
            val end = minOf(trimmed.length, match.range.last + 1 + half)
            val prefix = if (start > 0) "... " else ""
            val suffix = if (end < trimmed.length) " ..." else ""
            "$prefix${trimmed.substring(start, end).trim()}$suffix"
        }
    }

    private fun blank(word: String): Regex = Regex("(?i)\\b${Regex.escape(word)}\\b")

    private fun sourceLabel(digest: Digest): String {
        val page = digest.provenance.page
        val suffix = if (page != null) " p.$page" else ""
        return "${digest.provenance.documentName}$suffix"
    }
}
