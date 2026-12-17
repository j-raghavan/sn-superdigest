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
 * The user's decisions about suggested links between digests: pairs they
 * confirmed and pairs they dismissed. Links are undirected, so (a, b) and
 * (b, a) are the same decision. Approving clears a prior rejection and the
 * reverse, so the last word wins. Pure Kotlin; it serializes to JSON so the
 * device can persist it, and loads back the same way. The decisions shape
 * future suggestions through [DigestEngine.related].
 */
class LinkDecisions {
    private val approved = HashSet<String>()
    private val rejected = HashSet<String>()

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
        rejected.add(k)
    }

    fun approvedPartnersOf(id: String): Set<String> = partnersOf(approved, id)

    fun rejectedPartnersOf(id: String): Set<String> = partnersOf(rejected, id)

    fun toJson(): String {
        val obj =
            buildJsonObject {
                putJsonArray("approved") { approved.sorted().forEach { add(it) } }
                putJsonArray("rejected") { rejected.sorted().forEach { add(it) } }
            }
        return Json.encodeToString(JsonObject.serializer(), obj)
    }

    fun load(serialized: String) {
        val obj = Json.parseToJsonElement(serialized).jsonObject
        approved.clear()
        rejected.clear()
        obj["approved"]?.jsonArray?.forEach { approved.add(it.jsonPrimitive.content) }
        obj["rejected"]?.jsonArray?.forEach { rejected.add(it.jsonPrimitive.content) }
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
