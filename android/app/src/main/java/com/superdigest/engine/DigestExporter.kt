package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * Renders the imported digests to the two export formats the product promises,
 * so they stay the user's: JSON (the normalized model, for tools) and Markdown
 * (readable, grouped by source document). Pure string building over the engine
 * model, so it is unit-tested on the JVM; the device bridge writes the result
 * to a file the user chooses.
 */
object DigestExporter {
    private val json = Json { prettyPrint = true }

    fun toJson(digests: List<Digest>): String {
        val array =
            buildJsonArray {
                for (digest in digests) {
                    add(
                        buildJsonObject {
                            put("id", digest.id)
                            put("text", digest.text)
                            put("comment", digest.comment)
                            put("sourceType", digest.provenance.type.name)
                            put("sourcePath", digest.provenance.path)
                            put("sourcePage", digest.provenance.page)
                            put("documentName", digest.provenance.documentName)
                            put("createdAt", digest.createdAt)
                            put("modifiedAt", digest.modifiedAt)
                            put("hasHandwriting", digest.hasHandwriting)
                        },
                    )
                }
            }
        return json.encodeToString(JsonArray.serializer(), array)
    }

    fun toMarkdown(digests: List<Digest>): String {
        val byDocument = LinkedHashMap<String, MutableList<Digest>>()
        for (digest in digests) {
            byDocument.getOrPut(digest.provenance.documentName) { mutableListOf() }.add(digest)
        }

        val out = StringBuilder("# SuperDigest export\n\n")
        for ((document, entries) in byDocument) {
            out.append("## ").append(document).append("\n\n")
            for (digest in entries) {
                appendEntry(out, digest)
            }
        }
        return out.toString().trimEnd('\n') + "\n"
    }

    private fun appendEntry(
        out: StringBuilder,
        digest: Digest,
    ) {
        out.append("> ").append(digest.text).append("\n")
        if (digest.comment.isNotEmpty()) {
            out.append("\n").append(digest.comment).append("\n")
        }
        val page = digest.provenance.page
        val pageSuffix = if (page != null) " p.$page" else ""
        out
            .append("\n_")
            .append(digest.provenance.type.name)
            .append(pageSuffix)
            .append("_\n\n")
    }
}
