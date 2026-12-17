package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Random

/**
 * The Precision@5 acceptance harness (docs/adr/0002, #16). It measures how well
 * related() recovers a digest's topic: for every digest it takes the top five
 * neighbours and counts how many belong to the same topic, averaged over the
 * corpus. The target is ~0.70.
 *
 * Hand-labelling a real corpus is the true acceptance; this runs the same
 * measurement against a reproducible synthetic corpus (seeded, so it never
 * flakes) of 200 digests across 20 topics, each digest a bag of its topic's
 * words plus shared common words and occasional cross-topic noise, so the score
 * is well under a trivial 1.0 and a regression shows up. The corpus is held
 * out in build(); point meanPrecisionAtFive at a hand-labelled corpus to score
 * real data.
 */
class PrecisionAtFiveHarnessTest {
    private class Corpus(
        val digests: List<Digest>,
        val topicOf: Map<String, Int>,
    )

    @Test
    fun relatedDigestsClearThePrecisionAtFiveTarget() {
        val corpus = build()
        assertEquals(TOPICS * PER_TOPIC, corpus.digests.size)

        val similarity = DigestSimilarity(corpus.digests)
        val precision = meanPrecisionAtFive(similarity, corpus)

        assertTrue(
            "Precision@5 was $precision, below the $TARGET target",
            precision >= TARGET,
        )
    }

    private fun meanPrecisionAtFive(
        similarity: DigestSimilarity,
        corpus: Corpus,
    ): Double {
        var sum = 0.0
        for (digest in corpus.digests) {
            val topic = corpus.topicOf.getValue(digest.id)
            val hits =
                similarity
                    .related(digest, K)
                    .take(K)
                    .count { corpus.topicOf[it.digest.id] == topic }
            sum += hits.toDouble() / K
        }
        return sum / corpus.digests.size
    }

    private fun build(): Corpus {
        val random = Random(SEED)
        val topicWords = List(TOPICS) { t -> List(TOPIC_VOCAB) { "t${t}w$it" } }
        val commonWords = List(COMMON_POOL) { "common$it" }
        val digests = ArrayList<Digest>()
        val topicOf = HashMap<String, Int>()
        for (topic in 0 until TOPICS) {
            repeat(PER_TOPIC) {
                val id = "d${digests.size}"
                digests.add(digest(id, words(random, topicWords, commonWords, topic)))
                topicOf[id] = topic
            }
        }
        return Corpus(digests, topicOf)
    }

    private fun words(
        random: Random,
        topicWords: List<List<String>>,
        commonWords: List<String>,
        topic: Int,
    ): String {
        val words = ArrayList<String>()
        repeat(TOPIC_WORDS) { words.add(topicWords[topic][random.nextInt(TOPIC_VOCAB)]) }
        repeat(COMMON_WORDS) { words.add(commonWords[random.nextInt(COMMON_POOL)]) }
        if (random.nextDouble() < CROSS_TALK) {
            val other = (topic + 1) % TOPICS
            words.add(topicWords[other][random.nextInt(TOPIC_VOCAB)])
        }
        return words.joinToString(" ")
    }

    private fun digest(
        id: String,
        text: String,
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = "",
            // A unique document per digest, so the topic signal is only the words.
            provenance = Provenance(SourceType.NOTE, "Note/$id.note", null, id),
            createdAt = 0,
            modifiedAt = 0,
            hasHandwriting = false,
        )

    companion object {
        private const val TOPICS = 20
        private const val PER_TOPIC = 10
        private const val TOPIC_VOCAB = 10
        private const val TOPIC_WORDS = 6
        private const val COMMON_POOL = 5
        private const val COMMON_WORDS = 2
        private const val CROSS_TALK = 0.3
        private const val SEED = 42L
        private const val K = 5
        private const val TARGET = 0.70
    }
}
