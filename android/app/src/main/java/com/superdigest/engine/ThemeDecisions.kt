package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject

/**
 * The user's choices about the automatic themes: a custom name for a theme, and
 * whether it is pinned (kept first and never dropped by the map's node cap). A
 * theme is identified by a stable signature derived from its keywords, not its
 * position or its displayed name, so a choice re-applies after reclustering as
 * long as the theme's keywords are the same. Pure Kotlin; it serializes to JSON
 * so the device can persist it and load it back the same way, alongside the link
 * decisions. See [DigestEngine.themeViews].
 */
class ThemeDecisions {
    private val names = HashMap<String, String>()
    private val pinned = LinkedHashSet<String>()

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

    fun toJson(): String {
        val obj =
            buildJsonObject {
                putJsonObject("names") { names.toSortedMap().forEach { (key, value) -> put(key, value) } }
                putJsonArray("pinned") { pinned.forEach { add(it) } }
            }
        return Json.encodeToString(JsonObject.serializer(), obj)
    }

    fun load(serialized: String) {
        val obj = Json.parseToJsonElement(serialized).jsonObject
        names.clear()
        pinned.clear()
        obj["names"]?.jsonObject?.forEach { (key, value) -> names[key] = value.jsonPrimitive.content }
        obj["pinned"]?.jsonArray?.forEach { pinned.add(it.jsonPrimitive.content) }
    }
}

/**
 * A theme as the UI sees it: the cluster (its label already the custom name when
 * renamed), its stable signature (for rename/pin), and whether it is pinned.
 */
data class ThemeView(
    val cluster: Cluster,
    val signature: String,
    val pinned: Boolean,
)
