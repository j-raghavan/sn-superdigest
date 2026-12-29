package com.superdigest.bridge

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.superdigest.engine.Cluster
import com.superdigest.engine.Digest
import com.superdigest.engine.DigestEngine
import com.superdigest.engine.Flashcard
import com.superdigest.engine.MapNode
import com.superdigest.engine.Neighbour
import com.superdigest.engine.Progress
import com.superdigest.engine.Provenance
import com.superdigest.engine.SearchResult
import com.superdigest.engine.ThemeGraph
import com.superdigest.engine.ThemeView

/**
 * Turns the engine's results into the React Native bridge's WritableMap/Array
 * shapes the JS shim (src/native/engine.ts) expects. Pure marshalling, no logic,
 * so it is excluded from the coverage gate and verified on the device.
 *
 * One small function per result shape, so its function count is by design.
 */
@Suppress("TooManyFunctions")
internal object EngineMarshal {
    fun status(status: DigestEngine.Status): WritableMap =
        Arguments.createMap().apply {
            putInt("version", status.version)
            putInt("digestCount", status.digestCount)
        }

    fun progress(progress: Progress): WritableMap =
        Arguments.createMap().apply {
            putString("phase", progress.phase.name)
            putInt("done", progress.done)
            putInt("total", progress.total)
        }

    fun digests(items: List<Digest>): WritableArray = Arguments.createArray().apply { items.forEach { pushMap(digest(it)) } }

    fun searchResults(items: List<SearchResult>): WritableArray =
        Arguments.createArray().apply {
            items.forEach { result ->
                pushMap(
                    Arguments.createMap().apply {
                        putMap("digest", digest(result.digest))
                        putDouble("score", result.score)
                    },
                )
            }
        }

    fun flashcards(items: List<Flashcard>): WritableArray =
        Arguments.createArray().apply {
            items.forEach { card ->
                pushMap(
                    Arguments.createMap().apply {
                        putString("prompt", card.prompt)
                        putString("answer", card.answer)
                        putString("source", card.source)
                    },
                )
            }
        }

    fun neighbours(items: List<Neighbour>): WritableArray =
        Arguments.createArray().apply {
            items.forEach { neighbour ->
                pushMap(
                    Arguments.createMap().apply {
                        putMap("digest", digest(neighbour.digest))
                        putDouble("similarity", neighbour.similarity)
                        putArray("sharedTerms", strings(neighbour.sharedTerms))
                        putBoolean("approved", neighbour.approved)
                        neighbour.connectionType?.let { putString("connectionType", it) }
                    },
                )
            }
        }

    fun themeViews(items: List<ThemeView>): WritableArray =
        Arguments.createArray().apply {
            items.forEach { view ->
                pushMap(
                    cluster(view.cluster).apply {
                        putString("signature", view.signature)
                        putBoolean("pinned", view.pinned)
                        putBoolean("merged", view.merged)
                        putBoolean("custom", view.custom)
                        putString("query", view.query)
                        putArray("excludedIds", strings(view.excludedIds))
                    },
                )
            }
        }

    fun nodes(items: List<MapNode>): WritableArray =
        Arguments.createArray().apply {
            items.forEach { node ->
                pushMap(
                    Arguments.createMap().apply {
                        putMap("cluster", cluster(node.cluster))
                        putDouble("x", node.x)
                        putDouble("y", node.y)
                        putDouble("radius", node.radius)
                    },
                )
            }
        }

    fun themeGraph(graph: ThemeGraph): WritableMap =
        Arguments.createMap().apply {
            putArray(
                "themes",
                Arguments.createArray().apply {
                    graph.themes.forEach { node ->
                        pushMap(
                            Arguments.createMap().apply {
                                putString("label", node.label)
                                putInt("size", node.size)
                                putArray("keywords", strings(node.keywords))
                                putString("summary", node.summary)
                            },
                        )
                    }
                },
            )
            putArray(
                "links",
                Arguments.createArray().apply {
                    graph.links.forEach { link ->
                        pushMap(
                            Arguments.createMap().apply {
                                putInt("a", link.a)
                                putInt("b", link.b)
                                putInt("weight", link.weight)
                                putBoolean("confirmed", link.confirmed)
                            },
                        )
                    }
                },
            )
        }

    private fun digest(digest: Digest): WritableMap =
        Arguments.createMap().apply {
            putString("id", digest.id)
            putString("text", digest.text)
            putString("comment", digest.comment)
            putMap("provenance", provenance(digest.provenance))
            putDouble("createdAt", digest.createdAt.toDouble())
            putDouble("modifiedAt", digest.modifiedAt.toDouble())
            putBoolean("hasHandwriting", digest.hasHandwriting)
            putArray("keywords", strings(digest.keywords))
        }

    private fun provenance(provenance: Provenance): WritableMap =
        Arguments.createMap().apply {
            putString("type", provenance.type.name)
            putString("path", provenance.path)
            val page = provenance.page
            if (page != null) putString("page", page) else putNull("page")
            putString("documentName", provenance.documentName)
        }

    private fun cluster(cluster: Cluster): WritableMap =
        Arguments.createMap().apply {
            putString("label", cluster.label)
            putArray("keywords", strings(cluster.keywords))
            putString("summary", cluster.summary)
            putArray("members", digests(cluster.members))
        }

    private fun strings(values: List<String>): WritableArray = Arguments.createArray().apply { values.forEach { pushString(it) } }
}
