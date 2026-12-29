package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The custom-theme store and its overlay on the engine's themes: a user-created
 * theme holds the digests it is given, a digest belongs to at most one, and the
 * membership rides on the stable digest id so it survives reclustering and leaves
 * an unresolvable member out rather than misplacing it.
 */
class CustomThemesTest {
    // --- the store ---

    @Test
    fun createReturnsAnIdAndListsTheTheme() {
        val store = CustomThemes()
        val id = store.create("Research")

        assertTrue(id.startsWith("custom-"))
        assertEquals(listOf("Research"), store.all().map { it.name })
        assertEquals(id, store.all().single().id)
    }

    @Test
    fun aDigestBelongsToAtMostOneCustomTheme() {
        val store = CustomThemes()
        val a = store.create("A")
        val b = store.create("B")
        store.add(a, "gen-1")
        store.add(b, "gen-1")

        assertEquals(emptyList<String>(), store.all().first { it.id == a }.memberIds)
        assertEquals(listOf("gen-1"), store.all().first { it.id == b }.memberIds)
    }

    @Test
    fun removeAndDeleteTakeMembersAndThemesOut() {
        val store = CustomThemes()
        val id = store.create("A")
        store.add(id, "gen-1")
        store.add(id, "gen-2")
        store.remove(id, "gen-1")
        assertEquals(listOf("gen-2"), store.all().single().memberIds)

        store.delete(id)
        assertTrue(store.all().isEmpty())
    }

    @Test
    fun claimedIdsCountsOnlyResolvableMembers() {
        val store = CustomThemes()
        val id = store.create("A")
        store.add(id, "gen-present")
        store.add(id, "gen-missing")
        val present = listOf(digest("gen-present", "here"))

        assertEquals(setOf("gen-present"), store.claimedIds(present))
    }

    @Test
    fun roundTripsThroughJson() {
        val store = CustomThemes()
        val id = store.create("Research")
        store.add(id, "gen-1")
        store.add(id, "gen-2")

        val restored = CustomThemes()
        assertTrue(restored.load(store.toJson()))
        val theme = restored.all().single()
        assertEquals("Research", theme.name)
        assertEquals(listOf("gen-1", "gen-2"), theme.memberIds)
    }

    @Test
    fun aCorruptFileLoadsAsEmptyAndReturnsFalse() {
        val store = CustomThemes()
        store.create("A")

        assertFalse(store.load("{ not json"))
        assertTrue(store.all().isEmpty())
    }

    @Test
    fun loadToleratesAMissingNameAndMembersButRejectsAMissingId() {
        val store = CustomThemes()
        assertTrue(store.load("""[{"id":"custom-x"}]"""))
        val theme = store.all().single()
        assertEquals("", theme.name)
        assertEquals(emptyList<String>(), theme.memberIds)

        assertFalse(store.load("""[{"name":"no id"}]"""))
        assertTrue(store.all().isEmpty())
    }

    @Test
    fun renameAddAndRemoveOnAMissingThemeAreNoOps() {
        val store = CustomThemes()
        store.rename("missing", "x")
        store.add("missing", "gen-1")
        store.remove("missing", "gen-1")
        store.delete("missing")

        assertTrue(store.all().isEmpty())
    }

    @Test
    fun renameChangesTheName() {
        val store = CustomThemes()
        val id = store.create("Old")
        store.rename(id, "New")

        assertEquals("New", store.all().single().name)
    }

    // --- the engine overlay ---

    @Test
    fun aDigestInACustomThemeLeavesItsAutomaticClusterAndComesFirst() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("My theme")
        engine.addToCustomTheme(id, "3")

        val views = engine.themeViews()
        val first = views.first()
        assertTrue(first.custom)
        assertEquals("My theme", first.cluster.label)
        assertEquals(listOf("3"), first.cluster.members.map { it.id })
        // The digest no longer appears in any automatic theme.
        assertTrue(views.drop(1).none { view -> view.cluster.members.any { it.id == "3" } })
    }

    @Test
    fun aCustomThemeMembershipSurvivesReclustering() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("My theme")
        engine.addToCustomTheme(id, "3")

        // A reload (the provider returning the same rows reordered) reclusters.
        engine.load(sampleDigests().reversed())

        val custom = engine.themeViews().first { it.custom }
        assertEquals(listOf("3"), custom.cluster.members.map { it.id })
    }

    @Test
    fun anUnresolvableMemberIsLeftOutButTheThemeStays() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("My theme")
        engine.addToCustomTheme(id, "3")

        // The digest is gone on the next load; the theme stays, now empty.
        engine.load(sampleDigests().filterNot { it.id == "3" })

        val custom = engine.themeViews().first { it.custom }
        assertTrue(custom.cluster.members.isEmpty())
    }

    @Test
    fun renamingACustomThemeShowsTheNewLabelAndDeletingItRemovesTheView() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("Old name")
        engine.addToCustomTheme(id, "3")
        engine.renameCustomTheme(id, "New name")
        val renamed = engine.themeViews().first { it.custom }
        assertEquals("New name", renamed.cluster.label)

        engine.deleteCustomTheme(id)
        assertTrue(engine.themeViews().none { it.custom })
    }

    @Test
    fun removingADigestReturnsItToTheAutomaticThemes() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("My theme")
        engine.addToCustomTheme(id, "3")
        engine.removeFromCustomTheme(id, "3")

        val views = engine.themeViews()
        assertTrue(views.none { it.custom && it.cluster.members.any { m -> m.id == "3" } })
        assertTrue(views.any { !it.custom && it.cluster.members.any { m -> m.id == "3" } })
    }

    @Test
    fun claimingAWholeAutomaticClusterDropsIt() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("Garden")
        engine.addToCustomTheme(id, "3")
        engine.addToCustomTheme(id, "4")

        val views = engine.themeViews()
        // Neither gardening digest remains in any automatic theme.
        assertTrue(views.none { !it.custom && it.cluster.members.any { m -> m.id == "3" || m.id == "4" } })
        val custom = views.first { it.custom }
        val customMembers = custom.cluster.members.mapTo(mutableSetOf()) { it.id }
        assertEquals(setOf("3", "4"), customMembers)
    }

    private fun sampleDigests(): List<Digest> =
        listOf(
            digest("1", "deep work focus and attention"),
            digest("2", "deep work attention span"),
            digest("3", "gardening tomatoes and soil"),
            digest("4", "gardening compost and soil"),
        )

    private fun digest(
        id: String,
        text: String,
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = "",
            provenance = Provenance(SourceType.NOTE, "Note/$id.note", null, id),
            createdAt = id.hashCode().toLong(),
            modifiedAt = id.hashCode().toLong(),
            hasHandwriting = false,
        )
}
