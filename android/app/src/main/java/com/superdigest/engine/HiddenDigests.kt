package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive

/**
 * The digests the user has removed from SuperDigest. A soft delete: the id is
 * recorded here and [DigestEngine] leaves it out of every view it derives, but the
 * underlying Digest collection on the device is never touched (the plugin reads
 * that collection and never writes it, docs/adr/0001), so a removal is always
 * reversible by taking the id back out. Everything keys on the stable, collision-
 * free digest id from #38, so a removal can never fall on the wrong annotation.
 *
 * Persisted as a JSON array so it survives a restart, like the other decision
 * stores. A file left corrupt by a mid-write power loss loads as empty and returns
 * false, so a damaged file degrades to "nothing hidden" rather than failing the
 * start; the only cost is that a removal learned purely in that lost write comes
 * back.
 */
class HiddenDigests {
    // Insertion order kept, so the serialized file is stable as the user hides more.
    private val ids = LinkedHashSet<String>()

    val size: Int get() = ids.size

    operator fun contains(id: String): Boolean = id in ids

    /** Hide the digest [id] (idempotent). */
    fun hide(id: String) {
        ids.add(id)
    }

    /** Restore the digest [id] (idempotent). */
    fun unhide(id: String) {
        ids.remove(id)
    }

    fun toJson(): String = Json.encodeToString(JsonArray.serializer(), buildJsonArray { ids.forEach { add(it) } })

    /**
     * Replaces the set with the ids in [serialized] and returns true; on text that
     * is not the JSON this writes it leaves the set empty and returns false, so a
     * corrupt file degrades to "nothing hidden" and the caller can discard it rather
     * than the plugin failing to start.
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
