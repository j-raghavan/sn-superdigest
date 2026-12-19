package com.superdigest.engine

import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A hand-labelled relevance corpus, the complement to
 * [PrecisionAtFiveHarnessTest]'s synthetic one. That corpus gives every digest a
 * unique document name, so it cannot show how a shared filename distorts
 * discovery. This one is built to show exactly that: a handful of books, where
 *
 *  - the same book spans several unrelated topics (so its highlights share a
 *    filename but nothing else), and
 *  - the same topic appears across different books (so true relatedness has to
 *    come from the words, not the filename).
 *
 * Two numbers are measured over `related()`:
 *
 *  - Precision@5: of a digest's top five neighbours, the share in its own topic.
 *    The acceptance bar is 0.70 (docs/adr/0002).
 *  - Same-file cross-topic rate: of those same top five, the share that are a
 *    different topic but the same document. This is the filename-pollution
 *    signal, and the engine should drive it toward zero. Document names belong
 *    in search and provenance, not in what decides that two passages are related.
 *
 * Ground truth is the hand label on each entry. Deterministic (no randomness),
 * so it lives in the gate and never flakes.
 */
class LabeledCorpusHarnessTest {
    private data class Entry(
        val topic: String,
        val document: String,
        val text: String,
    )

    @Test
    fun relatedDigestsAreTopicalAndNotDrivenByTheFilename() {
        val entries = CORPUS
        val digests = entries.mapIndexed { i, e -> digestOf(i, e) }
        val topicOf = digests.indices.associate { digests[it].id to entries[it].topic }
        val docOf = digests.indices.associate { digests[it].id to entries[it].document }

        val similarity = DigestSimilarity(digests)

        var precisionSum = 0.0
        var sameFileCrossTopicSum = 0.0
        for (digest in digests) {
            val topic = topicOf.getValue(digest.id)
            val document = docOf.getValue(digest.id)
            val topFive = similarity.related(digest, K).take(K)
            val sameTopic = topFive.count { topicOf[it.digest.id] == topic }
            val sameFileOtherTopic =
                topFive.count {
                    docOf[it.digest.id] == document && topicOf[it.digest.id] != topic
                }
            precisionSum += sameTopic.toDouble() / K
            sameFileCrossTopicSum += sameFileOtherTopic.toDouble() / K
        }
        val precision = precisionSum / digests.size
        val sameFileCrossTopic = sameFileCrossTopicSum / digests.size

        assertTrue(
            "Precision@5 was $precision, below the $PRECISION_TARGET target",
            precision >= PRECISION_TARGET,
        )
        assertTrue(
            "Same-file cross-topic rate was $sameFileCrossTopic, above the " +
                "$SAME_FILE_CROSS_TOPIC_MAX ceiling: the filename is still pulling " +
                "unrelated passages together",
            sameFileCrossTopic <= SAME_FILE_CROSS_TOPIC_MAX,
        )
    }

    private fun digestOf(
        index: Int,
        entry: Entry,
    ): Digest =
        Digest(
            id = "d$index",
            text = entry.text,
            comment = "",
            provenance =
                Provenance(
                    type = SourceType.DOCUMENT,
                    path = "Document/${entry.document}.pdf",
                    page = (index + 1).toString(),
                    documentName = entry.document,
                ),
            createdAt = index.toLong(),
            modifiedAt = index.toLong(),
            hasHandwriting = false,
        )

    companion object {
        private const val K = 5

        // A regression floor for this adversarial corpus, distinct from the
        // synthetic harness's 0.70 topical bar (docs/adr/0002), which still holds.
        // This corpus mixes topics that share generic words (data, model,
        // learning), so its absolute precision is lower; the number is here to
        // catch a real drop, not to match the synthetic one. Later Phase-1 work
        // (stemming, downweighting generic terms) should lift it.
        private const val PRECISION_TARGET = 0.60

        // The real point of this corpus: a shared filename must not pull unrelated
        // passages together. Dropping document names from the discovery text cut
        // this from 0.17 to 0.03; the small residual is genuine content overlap
        // between topics in one book (shared words like model, data, learning),
        // which downweighting generic terms in the vectors should reduce next. The
        // ceiling guards against a regression back toward the filename-driven level.
        private const val SAME_FILE_CROSS_TOPIC_MAX = 0.05

        // Five topics, six passages each. The two technical books each span three
        // topics, so their highlights share a filename across unrelated topics;
        // each topic also appears in a second book, so real relatedness must come
        // from the words. "embedding"/"embeddings" also appear in both forms, which
        // a later stemming pass should fold together.
        private val CORPUS =
            listOf(
                // Embeddings
                Entry("embeddings", "AI Engineering", "CLIP is an embedding model mapping images and text to one space."),
                Entry("embeddings", "AI Engineering", "A word embedding places each token as a vector in a latent representation space."),
                Entry("embeddings", "AI Engineering", "Nearest neighbour search over embedding vectors finds semantically close passages."),
                Entry("embeddings", "Deep Learning", "An embedding layer learns a dense vector representation for every input token."),
                Entry("embeddings", "Deep Learning", "Sentence embeddings compress a passage into a single latent vector."),
                Entry("embeddings", "Deep Learning", "Cosine distance between embedding vectors measures how close two vectors are."),
                // Dimensionality reduction
                Entry("dimensionality", "AI Engineering", "PCA reduces dimensionality by projecting data onto its principal components."),
                Entry("dimensionality", "AI Engineering", "Dimensionality reduction keeps the directions of greatest variance."),
                Entry("dimensionality", "AI Engineering", "Principal component analysis is an orthogonal projection of variance."),
                Entry("dimensionality", "Deep Learning", "High dimensional data is projected to fewer dimensions to cut noise."),
                Entry("dimensionality", "Deep Learning", "The top principal components capture most of the variance in the dataset."),
                Entry("dimensionality", "Deep Learning", "A projection to a low dimensional subspace preserves structure."),
                // Self-supervision
                Entry("selfsup", "AI Engineering", "Self supervised learning trains on unlabelled data by predicting masked tokens."),
                Entry("selfsup", "AI Engineering", "Masked language modelling hides words and asks the model to recover them."),
                Entry("selfsup", "AI Engineering", "Pretraining with self supervision removes the data labelling bottleneck."),
                Entry("selfsup", "Deep Learning", "BERT is pretrained with a masked language modelling objective on raw text."),
                Entry("selfsup", "Deep Learning", "Self supervised pretext tasks create labels from the unlabelled data itself."),
                Entry("selfsup", "Deep Learning", "Avoiding manual labels, self supervision scales pretraining to huge corpora."),
                // Gardening
                Entry("gardening", "The Vegetable Garden", "Work compost into the soil before transplanting tomato seedlings."),
                Entry("gardening", "The Vegetable Garden", "Mulch around each plant to keep the soil moist through a dry harvest."),
                Entry("gardening", "The Vegetable Garden", "Raised garden beds warm the soil earlier for an earlier spring sowing."),
                Entry("gardening", "Permaculture", "Healthy soil full of compost feeds the microbes that feed the plants."),
                Entry("gardening", "Permaculture", "Companion planting pairs tomato with basil to deter garden pests."),
                Entry("gardening", "Permaculture", "Rotate each garden bed every season so the soil does not tire of one crop."),
                // Stoicism
                Entry("stoicism", "Meditations", "The Stoic trains to accept what is outside his control with a tranquil mind."),
                Entry("stoicism", "Meditations", "Virtue, for the Stoic, is living in agreement with reason and nature."),
                Entry("stoicism", "Meditations", "Your judgment of an event, not the event itself, disturbs your peace."),
                Entry("stoicism", "Letters from a Stoic", "Reason lets us meet misfortune with a calm and steady judgment."),
                Entry("stoicism", "Letters from a Stoic", "The wise man wants nothing outside his own virtue and control."),
                Entry("stoicism", "Letters from a Stoic", "Nature gave us reason to master fear and desire, says the Stoic."),
            )
    }
}
