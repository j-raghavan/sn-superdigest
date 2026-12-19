package com.superdigest.engine

/** A single active-recall card: a passage with one salient word hidden, and the word to recall. */
data class Flashcard(
    val prompt: String,
    val answer: String,
    val source: String,
)

/**
 * Builds cloze-deletion flashcards from digests for active recall: each card
 * hides the most salient word in a passage and asks the user to recall it. A
 * passage with no salient word (too short, or only stop words) makes no card.
 * Pure Kotlin, so it is unit-tested on the JVM.
 */
object Flashcards {
    private const val BLANK = "_____"

    fun from(
        digests: List<Digest>,
        count: Int,
    ): List<Flashcard> {
        if (count <= 0) return emptyList()
        return digests.mapNotNull { cardOf(it) }.take(count)
    }

    private fun cardOf(digest: Digest): Flashcard? {
        val word = Tokenizer.tokenize(digest.text).maxByOrNull { it.length } ?: return null
        val prompt = Regex("(?i)\\b${Regex.escape(word)}\\b").replaceFirst(digest.text, BLANK)
        return Flashcard(prompt, word, sourceLabel(digest))
    }

    private fun sourceLabel(digest: Digest): String {
        val page = digest.provenance.page
        val suffix = if (page != null) " p.$page" else ""
        return "${digest.provenance.documentName}$suffix"
    }
}
