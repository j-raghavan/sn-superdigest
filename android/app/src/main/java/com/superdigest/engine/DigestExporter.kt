package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** One confirmed connection for the research export: two passages and how they relate. */
data class ResearchConnection(
    val from: String,
    val relation: String,
    val to: String,
)

/**
 * Renders the imported digests to the export formats the product promises, so
 * they stay the user's: JSON (the normalized model, for tools), Markdown
 * (readable, grouped by source document), and a research document (grouped by
 * discovered theme, with the confirmed connections between passages) for
 * synthesis in a mind map or paper. Pure string building over the engine model,
 * so it is unit-tested on the JVM; the device bridge writes the result to a file.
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

    fun toResearch(
        themes: List<ThemeView>,
        connections: List<ResearchConnection>,
    ): String {
        val out = StringBuilder("# SuperDigest research export\n\n## Themes\n\n")
        for (theme in themes) {
            out.append("### ").append(theme.cluster.label).append("\n\n")
            for (digest in theme.cluster.members) {
                appendEntry(out, digest)
            }
        }
        if (connections.isNotEmpty()) {
            out.append("## Connections\n\n")
            for (c in connections) {
                out
                    .append("- ")
                    .append(c.from)
                    .append(" -> ")
                    .append(c.to)
                    .append(" _(")
                    .append(c.relation)
                    .append(")_\n")
            }
            out.append("\n")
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
