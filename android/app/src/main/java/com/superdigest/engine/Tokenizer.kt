package com.superdigest.engine

/**
 * Normalizes digest text into comparable tokens: lower-cased, split on any run
 * of non-alphanumeric characters, with very short tokens dropped. This is the
 * shared base of search and similarity, so it is kept free of Android and React
 * Native types and unit-tested as plain Kotlin.
 */
object Tokenizer {
    private const val MIN_LENGTH = 2
    private val NON_WORD = Regex("[^\\p{L}\\p{N}]+")

    fun tokenize(text: String): List<String> =
        text
            .lowercase()
            .split(NON_WORD)
            .filter { it.length >= MIN_LENGTH }
}
