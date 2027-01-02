package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject

/**
 * The user's choices about the automatic themes: a custom name for a theme,
 * whether it is pinned (kept first and never dropped by the map's node cap), and
 * which themes are merged into one. A theme is identified by a stable signature
 * derived from its keywords, not its position or its displayed name, so a choice
 * re-applies after reclustering as long as the theme's keywords are the same; a
 * merged theme is identified by the smallest signature in its group. Pure Kotlin;
 * it serializes to JSON so the device can persist it and load it back the same
 * way, alongside the link decisions. See [DigestEngine.themeViews].
 *
 * A small method per choice and its lookups, so its function count is by design.
 */
@Suppress("TooManyFunctions")
class ThemeDecisions {
    private val names = HashMap<String, String>()
    private val pinned = LinkedHashSet<String>()
    private val merges = mutableListOf<MutableSet<String>>()

    /** Set a custom name for the theme with [signature]; a blank name clears it. */
    fun rename(
        signature: String,
        name: String,
    ) {
        val trimmed = name.trim()
        if (trimmed.isEmpty()) names.remove(signature) else names[signature] = trimmed
    }

    /** Pin or unpin the theme with [signature]. */
    fun pin(
        signature: String,
        pin: Boolean,
    ) {
        if (pin) pinned.add(signature) else pinned.remove(signature)
    }

    /** The custom name for [signature], or null when the user has not renamed it. */
    fun nameOf(signature: String): String? = names[signature]

    /** Whether the theme with [signature] is pinned. */
    fun isPinned(signature: String): Boolean = signature in pinned

    /** Merge the themes with signatures [a] and [b] into one group. */
    fun merge(
        a: String,
        b: String,
    ) {
        if (a == b) return
        val groupA = groupContaining(a)
        val groupB = groupContaining(b)
        when {
            groupA != null && groupB != null && groupA !== groupB -> {
                groupA.addAll(groupB)
                merges.remove(groupB)
            }
            groupA != null && groupB == null -> groupA.add(b)
            groupA == null && groupB != null -> groupB.add(a)
            groupA == null && groupB == null -> merges.add(mutableSetOf(a, b))
            else -> Unit
        }
    }

    /** Break up the merge group that contains [signature], if any. */
    fun unmerge(signature: String) {
        groupContaining(signature)?.let { merges.remove(it) }
    }

    /** The whole merge group [signature] belongs to (two or more signatures), or null. */
    fun groupOf(signature: String): Set<String>? = groupContaining(signature)?.toSet()

    /** The representative of [signature]'s merge group (the smallest signature), or [signature]. */
    fun rootOf(signature: String): String = groupContaining(signature)?.minOrNull() ?: signature

    /**
     * The clustering these choices are keyed to ([DigestEngine.clusterKey]), or null for
     * a file saved before this was recorded. It keeps a move from being applied twice
     * when the choices were saved but the clusters they moved to were not.
     */
    var alignedTo: String? = null
        private set

    /**
     * Re-key every choice from the clustering [from] to the clustering [to] and return
     * whether there is anything new to save. [moves] gives each signature that changed
     * its new one, or null when its theme is gone and its choices go with it. Does
     * nothing but note [to] when the choices are not keyed to [from]. All at once, not
     * one by one: a signature can be vacated by one theme and taken by another.
     */
    fun move(
        moves: Map<String, String?>,
        from: String?,
        to: String,
    ): Boolean {
        val before = toJson()
        if (alignedTo == null || alignedTo == from) rekey(moves)
        alignedTo = to
        return toJson() != before
    }

    private fun rekey(moves: Map<String, String?>) {
        // A choice left from long ago under a signature now being moved onto would show
        // through, so it is cleared first.
        val changes = HashMap<String, String?>(moves)
        moves.values.filterNotNull().forEach { if (it !in changes) changes[it] = null }

        fun after(signature: String): String? = if (signature in changes) changes[signature] else signature

        val newNames = HashMap<String, String>()
        names.forEach { (signature, name) -> after(signature)?.let { newNames[it] = name } }
        val newPins = pinned.mapNotNullTo(LinkedHashSet()) { after(it) }
        val newMerges = mutableListOf<MutableSet<String>>()
        for (group in merges) {
            val parts = group.mapNotNullTo(mutableSetOf()) { after(it) }
            val oldRoot = group.min()
            val newRoot = parts.minOrNull() ?: continue
            if (parts.size > 1) newMerges.add(parts)
            if (newRoot != after(oldRoot)) {
                after(oldRoot)?.let {
                    newNames.remove(it)
                    newPins.remove(it)
                }
                giveRoot(newRoot, oldRoot, newNames, newPins)
            }
        }
        clearAll()
        names.putAll(newNames)
        pinned.addAll(newPins)
        merges.addAll(newMerges)
    }

    // A merged theme's own name and pin sit under its smallest signature. They stay with
    // the group when another part becomes the smallest, replacing any that part had from
    // before the merge.
    private fun giveRoot(
        newRoot: String,
        oldRoot: String,
        newNames: MutableMap<String, String>,
        newPins: MutableSet<String>,
    ) {
        val name = names[oldRoot]
        if (name != null) newNames[newRoot] = name else newNames.remove(newRoot)
        if (oldRoot in pinned) newPins.add(newRoot) else newPins.remove(newRoot)
    }

    private fun groupContaining(signature: String): MutableSet<String>? = merges.firstOrNull { signature in it }

    fun toJson(): String {
        val obj =
            buildJsonObject {
                putJsonObject("names") { names.toSortedMap().forEach { (key, value) -> put(key, value) } }
                putJsonArray("pinned") { pinned.forEach { add(it) } }
                putJsonArray("merges") {
                    merges.forEach { group -> addJsonArray { group.sorted().forEach { add(it) } } }
                }
                alignedTo?.let { put("alignedTo", it) }
            }
        return Json.encodeToString(JsonObject.serializer(), obj)
    }

    /**
     * Replaces the choices with those in [serialized] and returns true. When the
     * text is not the JSON this writes (a file truncated by a mid-write power loss,
     * say), it leaves the choices empty and returns false instead of throwing, so a
     * corrupt file degrades to "no choices" and the caller can discard it rather
     * than the plugin failing to start.
     */
    fun load(serialized: String): Boolean {
        clearAll()
        alignedTo = null
        return try {
            val obj = Json.parseToJsonElement(serialized).jsonObject
            obj["names"]?.let { element ->
                element.jsonObject.forEach { (key, value) -> names[key] = value.jsonPrimitive.content }
            }
            obj["pinned"]?.let { element ->
                element.jsonArray.forEach { pinned.add(it.jsonPrimitive.content) }
            }
            obj["merges"]?.let { element ->
                element.jsonArray.forEach { group ->
                    merges.add(group.jsonArray.map { it.jsonPrimitive.content }.toMutableSet())
                }
            }
            alignedTo = obj["alignedTo"]?.jsonPrimitive?.content
            true
        } catch (ignored: IllegalArgumentException) {
            clearAll()
            false
        }
    }

    private fun clearAll() {
        names.clear()
        pinned.clear()
        merges.clear()
    }
}

/**
 * A theme as the UI sees it: the cluster (its label already the custom name when
 * renamed), its stable signature (for rename/pin/merge, or the custom theme's id
 * when [custom]), whether it is pinned, whether it is a merge of two or more themes
 * (so the UI can offer Unmerge), whether it is a theme the user created themselves
 * (so the UI offers the custom-theme actions rather than rename/pin/merge), and the
 * saved search behind it when it is a saved-search theme ([query] is empty for every
 * other theme, so a non-empty query marks a custom theme as saved-search), and the
 * digest ids excluded from a saved-search theme (empty for every other theme), so
 * the UI can offer to add an excluded digest back.
 */
data class ThemeView(
    val cluster: Cluster,
    val signature: String,
    val pinned: Boolean,
    val merged: Boolean,
    val custom: Boolean,
    val query: String,
    val excludedIds: List<String>,
)
