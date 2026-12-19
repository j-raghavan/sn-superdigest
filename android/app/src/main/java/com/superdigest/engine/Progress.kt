package com.superdigest.engine

/**
 * A stage of the import pipeline the UI can name while the user waits. [READING]
 * covers parsing the backup and building the search index and similarity model
 * (fast); [CLUSTERING] covers building the similarity graph and finding themes;
 * [LABELING] covers naming each theme. Clustering and labelling are where the
 * time goes on a large collection, so those two report a running count.
 */
enum class ProgressPhase { READING, CLUSTERING, LABELING }

/**
 * One progress update: the current [phase] and how far through it we are, [done]
 * of [total]. A [total] of zero means the phase has no meaningful count (it is a
 * brief, indeterminate step), so the UI shows the phase name without a bar.
 */
data class Progress(
    val phase: ProgressPhase,
    val done: Int,
    val total: Int,
)

/**
 * Receives progress updates during a load or clustering pass. A pure engine seam
 * with no React Native dependency, so the engine stays JVM-unit-testable; the
 * bridge sets a listener that forwards each update to JS as a device event.
 */
fun interface ProgressListener {
    fun onProgress(progress: Progress)
}
