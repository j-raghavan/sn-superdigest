package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.putJsonArray

/**
 * The keywords the user has added to digests themselves. [DigestEngine] attaches a
 * digest's keywords to it when it derives its working set, so they ride along into
 * full-text search (a digest becomes findable by a word that is not in its text)
 * and are shown back on the digest. Keys are the stable, collision-free digest id
 * from #38, so a keyword can never land on the wrong annotation.
 *
 * Keywords are kept as the user typed them, trimmed, in the order added, with blanks
 * dropped and case-insensitive duplicates folded ("Deep" then "deep" stays one).
 *
 * Persisted as a JSON object of id to keyword array so it survives a restart, like
 * the other decision stores. A file left corrupt by a mid-write power loss loads as
 * empty and returns false, so a damaged file degrades to "no user keywords" rather
 * than failing the start.
 */
class DigestKeywords {
    // id -> its keywords, insertion order kept for both so the file and the display
    // read the same way every time.
    private val byId = LinkedHashMap<String, LinkedHashSet<String>>()

    /** The keywords on digest [id], in the order the user added them. */
    fun of(id: String): List<String> {
        val keywords = byId[id] ?: return emptyList()
        return keywords.toList()
    }

    /**
     * Add [keyword] to digest [id]: trimmed, ignored when blank, and folded when the
     * digest already has it under any casing, so the same word is never listed twice.
     */
    fun add(
        id: String,
        keyword: String,
    ) {
        val trimmed = keyword.trim()
        if (trimmed.isEmpty()) return
        val keywords = byId.getOrPut(id) { LinkedHashSet() }
        if (keywords.none { it.equals(trimmed, ignoreCase = true) }) keywords.add(trimmed)
    }

    /** Remove [keyword] from digest [id] (case-insensitively); drops the id when its last keyword goes. */
    fun remove(
        id: String,
        keyword: String,
    ) {
        val keywords = byId[id] ?: return
        keywords.removeAll { it.equals(keyword.trim(), ignoreCase = true) }
        if (keywords.isEmpty()) byId.remove(id)
    }

    fun toJson(): String =
        Json.encodeToString(
            JsonObject.serializer(),
            buildJsonObject {
                byId.forEach { (id, keywords) ->
                    putJsonArray(id) { keywords.forEach { add(it) } }
                }
            },
        )

    /**
     * Replaces the store with the mapping in [serialized] and returns true; on text
     * that is not the JSON this writes it leaves the store empty and returns false,
     * so a corrupt file degrades to "no user keywords" and the caller can discard it
     * rather than the plugin failing to start.
     */
    fun load(serialized: String): Boolean {
        byId.clear()
        return try {
            Json.parseToJsonElement(serialized).jsonObject.forEach { (id, element) ->
                val keywords = LinkedHashSet<String>()
                element.jsonArray.forEach { keywords.add(it.jsonPrimitive.content) }
                if (keywords.isNotEmpty()) byId[id] = keywords
            }
            true
        } catch (ignored: IllegalArgumentException) {
            byId.clear()
            false
        }
    }
}
