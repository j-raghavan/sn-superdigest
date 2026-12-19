package com.superdigest.engine

/**
 * One theme in the knowledge graph: its label, how many digests it holds, its
 * keywords and a short summary. The graph draws these around a central
 * "Collection" node, so the node itself carries no position; the view lays them
 * out deterministically.
 */
data class ThemeGraphNode(
    val label: String,
    val size: Int,
    val keywords: List<String>,
    val summary: String,
)

/**
 * A connection between two themes [a] and [b] (indices into the graph's theme
 * list). [weight] is how many cross-theme digest links back it, so a thicker
 * line means more ideas bridge the two themes; [confirmed] is true when the user
 * has confirmed at least one of those links, which the view draws solid rather
 * than dashed.
 */
data class ThemeGraphLink(
    val a: Int,
    val b: Int,
    val weight: Int,
    val confirmed: Boolean,
)

/**
 * The knowledge graph: the themes and the cross-theme connections between them.
 * This is the data behind the review's "Collection at the centre" graph mode,
 * which visualizes how ideas connect across themes rather than only which theme
 * a digest belongs to.
 */
data class ThemeGraph(
    val themes: List<ThemeGraphNode>,
    val links: List<ThemeGraphLink>,
)

/**
 * Builds a [ThemeGraph] from clustered themes and the similarity model: for each
 * digest it looks at its nearest neighbours and, whenever a neighbour sits in a
 * different theme, records a cross-theme connection between the two themes. Links
 * the user has confirmed always count (even below the similarity floor, since the
 * user said they belong together) and mark the connection confirmed. Superficial
 * matches are dropped by [minSimilarity], so a shared common word alone does not
 * bridge two themes. Pure Kotlin, unit-tested on the JVM.
 */
class ThemeGraphBuilder(
    private val clusters: List<Cluster>,
    private val similarity: DigestSimilarity,
    private val links: LinkDecisions,
    private val neighbourLimit: Int = DEFAULT_NEIGHBOURS,
    private val minSimilarity: Double = DEFAULT_MIN_SIMILARITY,
) {
    fun build(): ThemeGraph {
        val themeOf = HashMap<String, Int>()
        clusters.forEachIndexed { index, cluster ->
            cluster.members.forEach { themeOf[it.id] = index }
        }

        val weights = HashMap<Long, Int>()
        val confirmed = HashSet<Long>()
        clusters.forEachIndexed { index, cluster ->
            cluster.members.forEach { digest ->
                val approved = links.approvedPartnersOf(digest.id)
                // Confirmed links always bridge their themes, even with no shared
                // words, since the user said the two ideas belong together.
                approved.forEach { partnerId ->
                    val other = themeOf[partnerId] ?: return@forEach
                    if (other == index) return@forEach
                    val key = pairKey(index, other)
                    weights[key] = (weights[key] ?: 0) + 1
                    confirmed.add(key)
                }
                // Suggested links from similarity, strong matches only.
                similarity.related(digest, neighbourLimit).forEach { neighbour ->
                    val other = themeOf[neighbour.digest.id] ?: return@forEach
                    if (other == index || neighbour.digest.id in approved) return@forEach
                    if (neighbour.similarity < minSimilarity) return@forEach
                    val key = pairKey(index, other)
                    weights[key] = (weights[key] ?: 0) + 1
                }
            }
        }

        val graphLinks =
            weights
                .map { (key, weight) ->
                    val low = (key / STRIDE).toInt()
                    val high = (key % STRIDE).toInt()
                    ThemeGraphLink(low, high, weight, key in confirmed)
                }.sortedWith(
                    compareByDescending<ThemeGraphLink> { it.confirmed }
                        .thenByDescending { it.weight }
                        .thenBy { it.a }
                        .thenBy { it.b },
                )

        return ThemeGraph(
            themes =
                clusters.map {
                    ThemeGraphNode(it.label, it.members.size, it.keywords, it.summary)
                },
            links = graphLinks,
        )
    }

    private fun pairKey(
        a: Int,
        b: Int,
    ): Long {
        val low = minOf(a, b).toLong()
        val high = maxOf(a, b).toLong()
        return low * STRIDE + high
    }

    companion object {
        const val DEFAULT_NEIGHBOURS = 8
        const val DEFAULT_MIN_SIMILARITY = 0.08
        private const val STRIDE = 100_000L
    }
}
