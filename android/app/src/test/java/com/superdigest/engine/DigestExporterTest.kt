package com.superdigest.engine

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DigestExporterTest {
    private fun source(
        type: SourceType,
        documentName: String,
        page: String? = null,
    ): Provenance =
        Provenance(
            type = type,
            path = "Source/$documentName",
            page = page,
            documentName = documentName,
        )

    private fun digest(
        id: String,
        text: String,
        comment: String = "",
        provenance: Provenance = source(SourceType.DOCUMENT, "Book"),
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = comment,
            provenance = provenance,
            createdAt = 10,
            modifiedAt = 20,
            hasHandwriting = false,
        )

    @Test
    fun jsonEmitsTheNormalizedModel() {
        val out =
            DigestExporter.toJson(
                listOf(digest("kb-1", "a passage", provenance = source(SourceType.DOCUMENT, "Book", "17"))),
            )
        val obj =
            Json
                .parseToJsonElement(out)
                .jsonArray
                .single()
                .jsonObject

        assertEquals("kb-1", obj["id"]!!.jsonPrimitive.content)
        assertEquals("a passage", obj["text"]!!.jsonPrimitive.content)
        assertEquals("DOCUMENT", obj["sourceType"]!!.jsonPrimitive.content)
        assertEquals("17", obj["sourcePage"]!!.jsonPrimitive.content)
        assertEquals("Book", obj["documentName"]!!.jsonPrimitive.content)
        assertEquals(false, obj["hasHandwriting"]!!.jsonPrimitive.content.toBoolean())
    }

    @Test
    fun jsonForNoDigestsIsAnEmptyArray() {
        assertTrue(Json.parseToJsonElement(DigestExporter.toJson(emptyList())).jsonArray.isEmpty())
    }

    @Test
    fun markdownGroupsByDocumentAndKeepsProvenance() {
        val md =
            DigestExporter.toMarkdown(
                listOf(
                    digest(
                        "1",
                        "first highlight",
                        comment = "my note",
                        provenance = source(SourceType.DOCUMENT, "Book", "17"),
                    ),
                    digest("2", "second highlight", provenance = source(SourceType.DOCUMENT, "Book")),
                    digest("3", "a captured thought", provenance = source(SourceType.NOTE, "Ideas")),
                ),
            )

        assertTrue(md.startsWith("# SuperDigest export"))
        assertTrue(md.contains("## Book"))
        assertTrue(md.contains("## Ideas"))
        assertTrue(md.contains("> first highlight"))
        assertTrue(md.contains("my note"))
        assertTrue(md.contains("_DOCUMENT p.17_"))
        assertTrue(md.contains("> second highlight"))
        assertTrue(md.contains("_DOCUMENT_"))
        assertTrue(md.contains("> a captured thought"))
        assertTrue(md.contains("_NOTE_"))
        assertTrue(md.indexOf("## Book") < md.indexOf("## Ideas"))
    }

    @Test
    fun markdownForNoDigestsIsJustTheHeader() {
        assertEquals("# SuperDigest export\n", DigestExporter.toMarkdown(emptyList()))
    }

    @Test
    fun researchGroupsByThemeAndListsConnections() {
        val focus =
            Cluster(
                label = "Deep Work",
                keywords = listOf("deep", "work"),
                summary = "focus",
                members = listOf(digest("1", "deep work is valuable", comment = "my note")),
            )
        val themes =
            listOf(
                ThemeView(
                    focus,
                    "deep\u0000work",
                    pinned = false,
                    merged = false,
                    custom = false,
                    query = "",
                    excludedIds = emptyList(),
                ),
            )
        val connections =
            listOf(ResearchConnection("deep work is valuable", "Supports", "rest matters too"))

        val md = DigestExporter.toResearch(themes, connections)

        assertTrue(md.startsWith("# SuperDigest research export"))
        assertTrue(md.contains("## Themes"))
        assertTrue(md.contains("### Deep Work"))
        assertTrue(md.contains("> deep work is valuable"))
        assertTrue(md.contains("my note"))
        assertTrue(md.contains("## Connections"))
        assertTrue(md.contains("- deep work is valuable -> rest matters too _(Supports)_"))
    }

    @Test
    fun researchWithoutConnectionsOmitsTheConnectionsSection() {
        val theme =
            ThemeView(
                Cluster("A", listOf("a"), "a", listOf(digest("1", "an idea"))),
                "a",
                pinned = false,
                merged = false,
                custom = false,
                query = "",
                excludedIds = emptyList(),
            )
        val md = DigestExporter.toResearch(listOf(theme), emptyList())
        assertTrue(md.contains("### A"))
        assertTrue(!md.contains("## Connections"))
    }
}
