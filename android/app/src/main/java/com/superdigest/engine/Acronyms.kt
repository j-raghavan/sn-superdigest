package com.superdigest.engine

/**
 * Known technical acronyms, kept upper-cased in theme labels. Tokens are
 * lower-cased for indexing, so without this a theme about AI or CLIP would be
 * labelled "Ai" or "Clip"; [display] restores the conventional casing for the
 * label only, leaving the underlying tokens untouched. Pure Kotlin, unit-tested.
 */
object Acronyms {
    private val KNOWN =
        setOf(
            "ai",
            "ml",
            "nlp",
            "llm",
            "llms",
            "pca",
            "rag",
            "clip",
            "gpt",
            "bert",
            "cnn",
            "rnn",
            "gan",
            "vae",
            "svm",
            "knn",
            "gpu",
            "cpu",
            "api",
            "ocr",
            "sql",
            "html",
        )

    /** The display form of a keyword: upper-cased when it is a known acronym, Title Case otherwise. */
    fun display(word: String): String =
        if (word.lowercase() in KNOWN) {
            word.uppercase()
        } else {
            word.substring(0, 1).uppercase() + word.substring(1)
        }
}
