package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive

/**
 * The key-less base ids that have ever been shared by two distinct digests, so the
 * engine knows them to be ambiguous. A base id derived from edit-stable fields is
 * handed to a digest whole only while it belongs to exactly one digest; once two
 * annotations on a passage collide on it, both take a content-derived id instead
 * (see [withUniqueIds]) and the base id is recorded here. A later load holding only
 * one of the pair (the other was deleted) then still gives the survivor a
 * content-derived id rather than resurrecting the bare id, which would silently
 * pass it a link decision saved under that bare id before the collision. The
 * decision stays unresolved instead, the safe choice when the source cannot say
 * which annotation owns it.
 *
 * Persisted as a JSON array so it outlives a restart, as the link decisions keyed
 * to those ids do. A file left corrupt by a mid-write power loss loads as empty and
 * returns false, matching how the other decision stores self-heal; the only cost is
 * that an ambiguity learned purely in that lost write is forgotten.
 */
class AmbiguousBaseIds {
    private val ids = HashSet<String>()

    val size: Int get() = ids.size

    operator fun contains(baseId: String): Boolean = baseId in ids

    fun add(baseId: String) {
        ids.add(baseId)
    }

    fun toJson(): String = Json.encodeToString(JsonArray.serializer(), buildJsonArray { ids.sorted().forEach { add(it) } })

    /**
     * Replaces the set with the ids in [serialized] and returns true; on text that
     * is not the JSON this writes it leaves the set empty and returns false, so a
     * corrupt file degrades to "nothing known ambiguous" and the caller can discard
     * it rather than the plugin failing to start.
     */
    fun load(serialized: String): Boolean {
        ids.clear()
        return try {
            Json.parseToJsonElement(serialized).jsonArray.forEach { ids.add(it.jsonPrimitive.content) }
            true
        } catch (ignored: IllegalArgumentException) {
            ids.clear()
            false
        }
    }
}
