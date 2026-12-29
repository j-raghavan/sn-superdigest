package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The engine's user overlay: removing a digest (a reversible soft delete) and
 * adding the user's own keywords to one. Both re-derive the working set the index,
 * similarity model and clusters read, so a change shows at once without another
 * read from the source and without touching the device's own collection.
 */
class DigestUserDataTest {
    @Test
    fun hideRemovesADigestFromEveryView() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))

        engine.hide("1")

        assertEquals(listOf("beta separate"), engine.all().map { it.text })
        assertEquals(1, engine.status().digestCount)
        assertTrue(engine.search("alpha").isEmpty())
        assertEquals(1, engine.search("beta").size)
    }

    @Test
    fun unhideRestoresARemovedDigest() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))
        engine.hide("1")

        engine.unhide("1")

        assertEquals(listOf("alpha unique", "beta separate"), engine.all().map { it.text })
        assertEquals(1, engine.search("alpha").size)
    }

    @Test
    fun hidingBeforeAnyLoadDoesNotThrowAndIsAppliedOnTheNextLoad() {
        val engine = DigestEngine()

        engine.hide("1") // nothing loaded yet: no working set to re-derive

        assertEquals(emptyList<String>(), engine.all().map { it.text })
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))
        assertEquals(listOf("beta separate"), engine.all().map { it.text })
    }

    @Test
    fun reloadingTheSameSourceKeepsAHiddenDigestHidden() {
        val engine = DigestEngine()
        val source = listOf(digest("1", "alpha unique"), digest("2", "beta separate"))
        engine.load(source)
        engine.hide("1")

        engine.load(source) // identical source: the skip path still applies the overlay

        assertEquals(listOf("beta separate"), engine.all().map { it.text })
    }

    @Test
    fun addKeywordMakesADigestSearchableByItAndShowsItOnTheDigest() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))
        assertTrue(engine.search("zebra").isEmpty())

        engine.addKeyword("1", "zebra")

        assertEquals(
            "alpha unique",
            engine
                .search("zebra")
                .single()
                .digest.text,
        )
        assertEquals(listOf("zebra"), engine.all().first { it.id == "1" }.keywords)
    }

    @Test
    fun removeKeywordMakesItUnsearchableAgain() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique")))
        engine.addKeyword("1", "zebra")

        engine.removeKeyword("1", "zebra")

        assertTrue(engine.search("zebra").isEmpty())
        assertEquals(emptyList<String>(), engine.all().first().keywords)
    }

    @Test
    fun addingAKeywordTheDigestAlreadyHasDoesNotRebuild() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "alpha related")))
        engine.addKeyword("1", "zebra")
        val clusters = engine.clusters()

        engine.addKeyword("1", "zebra") // a duplicate: the working set is unchanged

        assertSame(clusters, engine.clusters())
    }

    @Test
    fun aKeywordDoesNotPullAnUnrelatedDigestIntoTheSameTheme() {
        val engine = DigestEngine()
        // Two unrelated passages; a shared user keyword is search-only, so it must
        // not make them cluster together (keywords stay out of discovery text).
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))
        engine.addKeyword("1", "shared")
        engine.addKeyword("2", "shared")

        val themeOfOne = engine.clusters().first { c -> c.members.any { it.id == "1" } }
        assertFalse(themeOfOne.members.any { it.id == "2" })
    }

    @Test
    fun hideManyRemovesEveryGivenDigestInOnePass() {
        val engine = DigestEngine()
        engine.load(
            listOf(digest("1", "alpha unique"), digest("2", "beta separate"), digest("3", "gamma distinct")),
        )

        engine.hideMany(listOf("1", "3"))

        assertEquals(listOf("beta separate"), engine.all().map { it.text })
    }

    @Test
    fun unhideManyRestoresEveryGivenDigest() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))
        engine.hideMany(listOf("1", "2"))

        engine.unhideMany(listOf("1", "2"))

        assertEquals(listOf("alpha unique", "beta separate"), engine.all().map { it.text })
    }

    @Test
    fun addKeywordToManyTagsEveryGivenDigest() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))

        engine.addKeywordToMany(listOf("1", "2"), "zebra")

        assertEquals(2, engine.search("zebra").size)
        assertEquals(listOf("zebra"), engine.all().first { it.id == "1" }.keywords)
        assertEquals(listOf("zebra"), engine.all().first { it.id == "2" }.keywords)
    }

    @Test
    fun addManyToCustomThemeFilesEveryGivenDigest() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))
        val id = engine.createCustomTheme("Keepers")

        engine.addManyToCustomTheme(id, listOf("1", "2"))

        val members =
            engine
                .themeViews()
                .first { it.signature == id }
                .cluster.members
                .map { it.id }
        assertEquals(listOf("1", "2"), members)
    }

    @Test
    fun createCustomThemeWithManyCreatesAThemeHoldingEveryGivenDigest() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha unique"), digest("2", "beta separate")))

        val id = engine.createCustomThemeWithMany("Keepers", listOf("1", "2"))

        val theme = engine.themeViews().first { it.signature == id }
        assertEquals("Keepers", theme.cluster.label)
        assertEquals(listOf("1", "2"), theme.cluster.members.map { it.id })
    }

    private fun digest(
        id: String,
        text: String,
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = "",
            provenance = Provenance(SourceType.NOTE, "Note/$id.note", null, id),
            createdAt = id.toLong(),
            modifiedAt = id.toLong(),
            hasHandwriting = false,
        )
}
