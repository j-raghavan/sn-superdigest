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
 * The user's decisions about suggested links between digests: pairs they
 * confirmed, pairs they dismissed, and the semantic type they gave a confirmed
 * link ("Supports", "Contrasts with" and the like). Links are undirected, so
 * (a, b) and (b, a) are the same decision. Approving clears a prior rejection and
 * the reverse, so the last word wins; dismissing also forgets the type. Pure
 * Kotlin; it serializes to JSON so the device can persist it, and loads back the
 * same way. The decisions shape future suggestions through [DigestEngine.related].
 *
 * A small method per decision and its lookups, so its function count is by design.
 */
@Suppress("TooManyFunctions")
class LinkDecisions {
    private val approved = HashSet<String>()
    private val rejected = HashSet<String>()
    private val types = HashMap<String, String>()

    fun approve(
        a: String,
        b: String,
    ) {
        val k = key(a, b)
        rejected.remove(k)
        approved.add(k)
    }

    fun reject(
        a: String,
        b: String,
    ) {
        val k = key(a, b)
        approved.remove(k)
        types.remove(k)
        rejected.add(k)
    }

    /** Confirm the link between [a] and [b] and give it a semantic [type] (blank clears the type). */
    fun setType(
        a: String,
        b: String,
        type: String,
    ) {
        val k = key(a, b)
        rejected.remove(k)
        approved.add(k)
        if (type.isBlank()) types.remove(k) else types[k] = type.trim()
    }

    /** The semantic type the user gave the link between [a] and [b], or null. */
    fun typeOf(
        a: String,
        b: String,
    ): String? = types[key(a, b)]

    fun approvedPartnersOf(id: String): Set<String> = partnersOf(approved, id)

    fun rejectedPartnersOf(id: String): Set<String> = partnersOf(rejected, id)

    fun toJson(): String {
        val obj =
            buildJsonObject {
                putJsonArray("approved") { approved.sorted().forEach { add(it) } }
                putJsonArray("rejected") { rejected.sorted().forEach { add(it) } }
                putJsonObject("types") { types.toSortedMap().forEach { (k, value) -> put(k, value) } }
            }
        return Json.encodeToString(JsonObject.serializer(), obj)
    }

    /**
     * Replaces the decisions with those in [serialized] and returns true. When the
     * text is not the JSON this writes (a file truncated by a mid-write power loss,
     * say), it leaves the decisions empty and returns false instead of throwing, so
     * a corrupt file degrades to "no decisions" and the caller can discard it rather
     * than the plugin failing to start.
     */
    fun load(serialized: String): Boolean {
        clearAll()
        return try {
            val obj = Json.parseToJsonElement(serialized).jsonObject
            obj["approved"]?.let { element -> element.jsonArray.forEach { approved.add(it.jsonPrimitive.content) } }
            obj["rejected"]?.let { element -> element.jsonArray.forEach { rejected.add(it.jsonPrimitive.content) } }
            obj["types"]?.let { element ->
                element.jsonObject.forEach { (k, value) -> types[k] = value.jsonPrimitive.content }
            }
            true
        } catch (ignored: IllegalArgumentException) {
            clearAll()
            false
        }
    }

    private fun clearAll() {
        approved.clear()
        rejected.clear()
        types.clear()
    }

    private fun partnersOf(
        keys: Set<String>,
        id: String,
    ): Set<String> =
        keys
            .mapNotNull { k ->
                val (a, b) = split(k)
                when (id) {
                    a -> b
                    b -> a
                    else -> null
                }
            }.toSet()

    private fun key(
        a: String,
        b: String,
    ): String = if (a <= b) "$a$SEP$b" else "$b$SEP$a"

    private fun split(k: String): Pair<String, String> {
        val i = k.indexOf(SEP)
        return k.substring(0, i) to k.substring(i + SEP.length)
    }

    companion object {
        private const val SEP = "\u0000"
    }
}
