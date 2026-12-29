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

/** How a custom theme decides its members: a hand-picked list, or a saved query. */
enum class CustomThemeKind { MANUAL, SEARCH }

/** The outcome of [CustomThemes.saveOrRollback]: whether the write took, and the mutation's value. */
data class SaveResult(
    val saved: Boolean,
    val value: Any?,
)

/**
 * A theme the user created. A [MANUAL][CustomThemeKind.MANUAL] theme holds the
 * digests they assigned, in the order added. A [SEARCH][CustomThemeKind.SEARCH]
 * theme holds a [query] whose live matches are its members, minus the
 * [excludedIds] the user dropped as false positives. [DigestEngine.themeViews]
 * resolves the members and overlays the theme on the clustered result, additively:
 * a digest keeps its automatic home and also appears here.
 */
data class CustomTheme(
    val id: String,
    val name: String,
    val kind: CustomThemeKind,
    val memberIds: List<String>,
    val query: String,
    val excludedIds: List<String>,
)

/**
 * The user's custom themes. Everything keys on the stable, collision-free digest id
 * from #38, so a manual member that no longer resolves, or a saved-search exclusion,
 * can never land on the wrong annotation. A digest may belong to any number of
 * manual themes (membership is a tag, not a move). Pure Kotlin; serializes to JSON
 * so the device persists it alongside the other decision stores and loads it back
 * the same way.
 *
 * A small method per operation and its lookups, so its function count is by design.
 */
@Suppress("TooManyFunctions")
class CustomThemes {
    // id -> theme, in creation order so the UI shows them as the user built them.
    private val themes = LinkedHashMap<String, MutableTheme>()

    private class MutableTheme(
        var name: String,
        val kind: CustomThemeKind,
        val memberIds: LinkedHashSet<String>,
        var query: String,
        val excludedIds: LinkedHashSet<String>,
    )

    /** Create a manual theme named [name] and return its new stable id. */
    fun createManual(name: String): String {
        val id = newId()
        themes[id] = MutableTheme(name.trim(), CustomThemeKind.MANUAL, LinkedHashSet(), "", LinkedHashSet())
        return id
    }

    /** Create a saved-search theme named [name] for [query] and return its new stable id. */
    fun createSearch(
        name: String,
        query: String,
    ): String {
        val id = newId()
        themes[id] = MutableTheme(name.trim(), CustomThemeKind.SEARCH, LinkedHashSet(), query.trim(), LinkedHashSet())
        return id
    }

    /** Rename the theme [id], if it exists. */
    fun rename(
        id: String,
        name: String,
    ) {
        themes[id]?.let { it.name = name.trim() }
    }

    /** Delete the theme [id], if it exists. */
    fun delete(id: String) {
        themes.remove(id)
    }

    /**
     * Add [digestId] to the theme [id]: a hand-picked member of a manual theme, or,
     * for a saved-search theme, clear the digest's exclusion so it rejoins the live
     * matches. Add and [remove] are inverse for both kinds, so a mistaken removal
     * can always be undone.
     */
    fun add(
        id: String,
        digestId: String,
    ) {
        val theme = themes[id] ?: return
        when (theme.kind) {
            CustomThemeKind.MANUAL -> theme.memberIds.add(digestId)
            CustomThemeKind.SEARCH -> theme.excludedIds.remove(digestId)
        }
    }

    /**
     * Remove [digestId] from the theme [id]: drop a manual member, or exclude a
     * saved-search match so it stays out of the theme's live results.
     */
    fun remove(
        id: String,
        digestId: String,
    ) {
        val theme = themes[id] ?: return
        when (theme.kind) {
            CustomThemeKind.MANUAL -> theme.memberIds.remove(digestId)
            CustomThemeKind.SEARCH -> theme.excludedIds.add(digestId)
        }
    }

    /** Every custom theme, in creation order. */
    fun all(): List<CustomTheme> =
        themes.map { (id, theme) ->
            CustomTheme(id, theme.name, theme.kind, theme.memberIds.toList(), theme.query, theme.excludedIds.toList())
        }

    fun toJson(): String {
        val array =
            buildJsonArray {
                themes.forEach { (id, theme) ->
                    addJsonObject {
                        put("id", id)
                        put("name", theme.name)
                        put("kind", theme.kind.name.lowercase())
                        putJsonArray("members") { theme.memberIds.forEach { add(it) } }
                        put("query", theme.query)
                        putJsonArray("excluded") { theme.excludedIds.forEach { add(it) } }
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
     * A theme with no "kind" loads as manual, so an earlier manual-only file still reads.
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
        val kind = if (obj["kind"]?.let { it.jsonPrimitive.content } == "search") CustomThemeKind.SEARCH else CustomThemeKind.MANUAL
        val query = obj["query"]?.let { it.jsonPrimitive.content }.orEmpty()
        themes[id] = MutableTheme(name, kind, idSet(obj, "members"), query, idSet(obj, "excluded"))
    }

    private fun idSet(
        obj: JsonObject,
        field: String,
    ): LinkedHashSet<String> {
        val out = LinkedHashSet<String>()
        obj[field]?.let { element -> element.jsonArray.forEach { out.add(it.jsonPrimitive.content) } }
        return out
    }

    private fun newId(): String = "custom-${UUID.randomUUID()}"

    /**
     * Apply [mutate], then persist the result with [save] (which writes the
     * serialized store and reports whether the write took). If the write fails,
     * roll the store back to its state before [mutate], so a failed edit is undone
     * rather than left in memory to be flushed by a later successful save. Returns
     * whether it saved and the value [mutate] produced (a new theme's id, or null).
     */
    fun saveOrRollback(
        save: (String) -> Boolean,
        mutate: () -> Any?,
    ): SaveResult {
        val snapshot = toJson()
        val value = mutate()
        val saved = save(toJson())
        if (!saved) load(snapshot)
        return SaveResult(saved, value)
    }
}
