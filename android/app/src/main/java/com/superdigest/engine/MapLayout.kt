package com.superdigest.engine

import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * A theme placed on the knowledge map: its cluster, a position in the unit
 * square (0..1, origin top-left) and a radius (also 0..1) that grows with how
 * many digests it holds.
 */
data class MapNode(
    val cluster: Cluster,
    val x: Double,
    val y: Double,
    val radius: Double,
)

/**
 * Lays the theme clusters out for the knowledge map as a precomputed static
 * arrangement: no physics, no animation, stable from one render to the next, so
 * it is kind to e-ink (docs/adr/0002). The biggest themes sit near the centre
 * and the rest spiral out on a golden-angle (phyllotaxis) pattern, which spreads
 * a handful of nodes evenly without overlap tuning. Only the largest [MAX_NODES]
 * themes are shown. Pure Kotlin, unit-tested on the JVM; the view just plots the
 * nodes it returns.
 */
object MapLayout {
    const val MAX_NODES = 15

    private const val GOLDEN_ANGLE = 2.399963229728653
    private const val CENTER = 0.5
    private const val SPREAD = 0.42
    private const val MIN_RADIUS = 0.03
    private const val MAX_RADIUS = 0.12

    fun layout(clusters: List<Cluster>): List<MapNode> {
        val shown = clusters.sortedByDescending { it.members.size }.take(MAX_NODES)
        if (shown.isEmpty()) return emptyList()

        val largest =
            shown
                .first()
                .members.size
                .toDouble()
        val total = shown.size
        return shown.mapIndexed { i, cluster ->
            val ringRadius = SPREAD * sqrt((i + HALF) / total)
            val angle = i * GOLDEN_ANGLE
            MapNode(
                cluster = cluster,
                x = CENTER + ringRadius * cos(angle),
                y = CENTER + ringRadius * sin(angle),
                radius = nodeRadius(cluster.members.size, largest),
            )
        }
    }

    private fun nodeRadius(
        count: Int,
        largest: Double,
    ): Double = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * sqrt(count / largest)

    private const val HALF = 0.5
}
