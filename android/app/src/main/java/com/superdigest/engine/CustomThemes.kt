package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import java.util.UUID

/**
 * A theme the user created and fills themselves: a stable generated id, a name,
 * and the digests they assigned to it, in the order added. It stands alongside the
 * automatic themes; [DigestEngine.themeViews] overlays it on the clustered result,
 * pulling each assigned digest out of its automatic cluster.
 */
data class CustomTheme(
    val id: String,
    val name: String,
    val memberIds: List<String>,
)

/**
 * The user's custom themes. Membership keys on the digest id, so it rides on the
 * stable, collision-free id from #38: a member id that matches no current digest
 * (deleted, or ambiguous and re-suffixed) resolves to nothing and that digest keeps
 * its automatic home, the same "unresolved rather than misattributed" rule the link
 * decisions follow. A digest belongs to at most one custom theme: adding it to one
 * removes it from any other. Pure Kotlin; serializes to JSON so the device persists
 * it alongside the other decision stores, and loads it back the same way.
 *
 * A small method per operation and its lookups, so its function count is by design.
 */
@Suppress("TooManyFunctions")
class CustomThemes {
    // id -> (name, member ids), both the themes and each theme's members kept in
    // insertion order so the UI shows them as the user built them.
    private val themes = LinkedHashMap<String, MutableTheme>()

    private class MutableTheme(
        var name: String,
        val memberIds: LinkedHashSet<String>,
    )

    /** Create a theme named [name] and return its new stable id. */
    fun create(name: String): String {
        val id = "custom-${UUID.randomUUID()}"
        themes[id] = MutableTheme(name.trim(), LinkedHashSet())
        return id
    }

    /** Rename the theme [id], if it exists. */
    fun rename(
        id: String,
        name: String,
    ) {
        themes[id]?.let { it.name = name.trim() }
    }

    /** Delete the theme [id], if it exists; its members fall back to their automatic clusters. */
    fun delete(id: String) {
        themes.remove(id)
    }

    /** Assign [digestId] to theme [id], removing it from any other custom theme first. */
    fun add(
        id: String,
        digestId: String,
    ) {
        val theme = themes[id] ?: return
        themes.values.forEach { if (it !== theme) it.memberIds.remove(digestId) }
        theme.memberIds.add(digestId)
    }

    /** Remove [digestId] from theme [id]; the digest falls back to its automatic cluster. */
    fun remove(
        id: String,
        digestId: String,
    ) {
        themes[id]?.let { it.memberIds.remove(digestId) }
    }

    /** Every custom theme, in creation order. */
    fun all(): List<CustomTheme> = themes.map { (id, theme) -> CustomTheme(id, theme.name, theme.memberIds.toList()) }

    /** The ids assigned to any custom theme that match a digest in [current]. */
    fun claimedIds(current: Collection<Digest>): Set<String> {
        val present = current.mapTo(HashSet()) { it.id }
        return themes.values.flatMap { it.memberIds }.filterTo(HashSet()) { it in present }
    }

    fun toJson(): String {
        val array =
            buildJsonArray {
                themes.forEach { (id, theme) ->
                    addJsonObject {
                        put("id", id)
                        put("name", theme.name)
                        putJsonArray("members") { theme.memberIds.forEach { add(it) } }
                    }
                }
            }
        return Json.encodeToString(JsonArray.serializer(), array)
    }

    /**
     * Replaces the themes with those in [serialized] and returns true. On text that
     * is not the JSON this writes (a file truncated by a mid-write power loss, say)
     * it leaves the themes empty and returns false, so a corrupt file degrades to
     * "no custom themes" and the caller can discard it rather than failing to start.
     */
    fun load(serialized: String): Boolean {
        themes.clear()
        return try {
            Json.parseToJsonElement(serialized).jsonArray.forEach { parseTheme(it.jsonObject) }
            true
        } catch (ignored: IllegalArgumentException) {
            themes.clear()
            false
        }
    }

    private fun parseTheme(obj: JsonObject) {
        val idElement = obj["id"] ?: throw IllegalArgumentException("custom theme missing id")
        val id = idElement.jsonPrimitive.content
        val name = obj["name"]?.let { it.jsonPrimitive.content }.orEmpty()
        val members = LinkedHashSet<String>()
        obj["members"]?.let { element -> element.jsonArray.forEach { members.add(it.jsonPrimitive.content) } }
        themes[id] = MutableTheme(name, members)
    }
}
