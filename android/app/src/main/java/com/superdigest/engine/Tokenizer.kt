package com.superdigest.engine

/**
 * Normalizes digest text into comparable tokens: lower-cased, split on any run
 * of non-alphanumeric characters, with very short tokens and common English
 * stop words dropped. Removing stop words keeps function words ("the", "and",
 * "you") out of search, similarity and the cluster labels, where they otherwise
 * dominate and bury the words that actually say what a digest is about. This is
 * the shared base of search and similarity, so it is kept free of Android and
 * React Native types and unit-tested as plain Kotlin.
 */
object Tokenizer {
    private const val MIN_LENGTH = 2
    private val NON_WORD = Regex("[^\\p{L}\\p{N}]+")

    // OCR and PDF extraction break a word across a line with a hyphen and a space
    // ("exper- tise"). Rejoin those so the whole word is indexed, while a real
    // hyphenated compound ("self-supervised", no space) still splits normally.
    private val HYPHEN_BREAK = Regex("(\\p{L})-\\s+(\\p{L})")

    private val STOP_WORDS =
        setOf(
            "a",
            "about",
            "above",
            "after",
            "again",
            "all",
            "also",
            "am",
            "an",
            "and",
            "any",
            "are",
            "as",
            "at",
            "be",
            "because",
            "been",
            "before",
            "being",
            "below",
            "between",
            "both",
            "but",
            "by",
            "can",
            "could",
            "did",
            "do",
            "does",
            "doing",
            "down",
            "during",
            "each",
            "eg",
            "etc",
            "few",
            "for",
            "from",
            "further",
            "had",
            "has",
            "have",
            "having",
            "he",
            "hence",
            "her",
            "here",
            "hers",
            "herself",
            "him",
            "himself",
            "his",
            "how",
            "however",
            "ie",
            "if",
            "in",
            "into",
            "is",
            "it",
            "its",
            "itself",
            "just",
            "me",
            "more",
            "most",
            "my",
            "myself",
            "no",
            "nor",
            "not",
            "now",
            "of",
            "off",
            "on",
            "once",
            "only",
            "or",
            "other",
            "our",
            "ours",
            "ourselves",
            "out",
            "over",
            "own",
            "same",
            "she",
            "should",
            "so",
            "some",
            "such",
            "than",
            "that",
            "the",
            "their",
            "theirs",
            "them",
            "themselves",
            "then",
            "there",
            "therefore",
            "these",
            "they",
            "this",
            "those",
            "through",
            "thus",
            "to",
            "too",
            "under",
            "until",
            "up",
            "us",
            "very",
            "was",
            "we",
            "were",
            "what",
            "when",
            "where",
            "whether",
            "which",
            "while",
            "who",
            "whom",
            "why",
            "will",
            "with",
            "would",
            "you",
            "your",
            "yours",
            "yourself",
            "yourselves",
        )

    fun tokenize(text: String): List<String> = words(text).filterNot { isStopWord(it) }

    /** Whether [word] is one of the English stop words [tokenize] drops. */
    internal fun isStopWord(word: String): Boolean = word in STOP_WORDS

    /** Every word of [text] as [tokenize] splits it, stop words included, so a passage's language can be read. */
    internal fun words(text: String): List<String> =
        HYPHEN_BREAK
            .replace(text) { "${it.groupValues[1]}${it.groupValues[2]}" }
            .lowercase()
            .split(NON_WORD)
            .filter { it.length >= MIN_LENGTH }
}
