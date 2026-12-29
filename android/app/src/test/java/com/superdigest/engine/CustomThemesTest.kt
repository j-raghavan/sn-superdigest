package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The custom-theme store and its additive overlay on the engine's themes. A manual
 * theme holds hand-picked digests (a digest may be in several, and stays in its
 * automatic cluster too); a saved-search theme holds the live matches of its query
 * minus the ids the user excluded. Everything rides on the stable digest id from
 * #38, so a member or exclusion is left out rather than misattributed.
 */
class CustomThemesTest {
    // --- the store ---

    @Test
    fun createManualReturnsAnIdAndListsThemeAsManual() {
        val store = CustomThemes()
        val id = store.createManual("Research")

        assertTrue(id.startsWith("custom-"))
        val theme = store.all().single()
        assertEquals("Research", theme.name)
        assertEquals(CustomThemeKind.MANUAL, theme.kind)
        assertEquals(emptyList<String>(), theme.memberIds)
    }

    @Test
    fun createSearchStoresTheQueryAndKind() {
        val store = CustomThemes()
        val id = store.createSearch("Gardens", "gardening")

        val theme = store.all().single { it.id == id }
        assertEquals(CustomThemeKind.SEARCH, theme.kind)
        assertEquals("gardening", theme.query)
    }

    @Test
    fun aDigestCanBeInSeveralManualThemes() {
        val store = CustomThemes()
        val a = store.createManual("A")
        val b = store.createManual("B")
        store.add(a, "gen-1")
        store.add(b, "gen-1")

        assertEquals(listOf("gen-1"), store.all().first { it.id == a }.memberIds)
        assertEquals(listOf("gen-1"), store.all().first { it.id == b }.memberIds)
    }

    @Test
    fun removeDropsAManualMemberButExcludesASavedSearchMatch() {
        val store = CustomThemes()
        val manual = store.createManual("A")
        store.add(manual, "gen-1")
        store.remove(manual, "gen-1")
        assertEquals(emptyList<String>(), store.all().first { it.id == manual }.memberIds)

        val search = store.createSearch("S", "soil")
        store.remove(search, "gen-9")
        val theme = store.all().first { it.id == search }
        assertEquals(listOf("gen-9"), theme.excludedIds)
    }

    @Test
    fun addToASavedSearchThemeRestoresAnExclusionRatherThanAddingAMember() {
        val store = CustomThemes()
        val search = store.createSearch("S", "soil")
        store.remove(search, "gen-1") // exclude a match
        assertEquals(listOf("gen-1"), store.all().single().excludedIds)

        store.add(search, "gen-1") // add it back
        val theme = store.all().single()
        assertEquals(emptyList<String>(), theme.excludedIds)
        assertEquals(emptyList<String>(), theme.memberIds)
    }

    @Test
    fun aFailedSaveRollsBackSoAFailedEditIsNotFlushedByALaterSave() {
        val store = CustomThemes()
        val a = store.createManual("A")

        // Deleting A with a failing write rolls the store back: A is still here.
        val failed = store.saveOrRollback({ false }) { store.delete(a) }
        assertFalse(failed.saved)
        assertTrue(store.all().any { it.id == a })

        // A later successful edit of a different theme persists a store that still
        // carries A, so A survives the next save and a reload from it.
        val b = store.createManual("B")
        var written = ""
        val ok =
            store.saveOrRollback({ json ->
                written = json
                true
            }) { store.rename(b, "B2") }
        assertTrue(ok.saved)
        val restored = CustomThemes()
        assertTrue(restored.load(written))
        assertTrue(restored.all().any { it.id == a })
        assertEquals("B2", restored.all().first { it.id == b }.name)
    }

    @Test
    fun saveOrRollbackReturnsTheMutationsValueWhenTheWriteTakes() {
        val store = CustomThemes()
        val result = store.saveOrRollback({ true }) { store.createManual("A") }
        assertTrue(result.saved)
        assertTrue((result.value as String).startsWith("custom-"))
        assertTrue(store.all().any { it.id == result.value })
    }

    @Test
    fun deleteRemovesTheTheme() {
        val store = CustomThemes()
        val id = store.createManual("A")
        store.delete(id)
        assertTrue(store.all().isEmpty())
    }

    @Test
    fun renameChangesTheName() {
        val store = CustomThemes()
        val id = store.createManual("Old")
        store.rename(id, "New")
        assertEquals("New", store.all().single().name)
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
    fun roundTripsBothKindsThroughJson() {
        val store = CustomThemes()
        val manual = store.createManual("Reading")
        store.add(manual, "gen-1")
        store.add(manual, "gen-2")
        val search = store.createSearch("Gardens", "gardening")
        store.remove(search, "gen-7")

        val restored = CustomThemes()
        assertTrue(restored.load(store.toJson()))
        val back = restored.all()
        val m = back.first { it.id == manual }
        assertEquals(CustomThemeKind.MANUAL, m.kind)
        assertEquals(listOf("gen-1", "gen-2"), m.memberIds)
        val s = back.first { it.id == search }
        assertEquals(CustomThemeKind.SEARCH, s.kind)
        assertEquals("gardening", s.query)
        assertEquals(listOf("gen-7"), s.excludedIds)
    }

    @Test
    fun aThemeWithoutAKindLoadsAsManual() {
        val store = CustomThemes()
        assertTrue(store.load("""[{"id":"custom-x","name":"Legacy","members":["gen-1"]}]"""))
        val theme = store.all().single()
        assertEquals(CustomThemeKind.MANUAL, theme.kind)
        assertEquals(listOf("gen-1"), theme.memberIds)
    }

    @Test
    fun loadToleratesMissingFieldsButRejectsAMissingId() {
        val store = CustomThemes()
        assertTrue(store.load("""[{"id":"custom-x"}]"""))
        val theme = store.all().single()
        assertEquals("", theme.name)
        assertEquals(emptyList<String>(), theme.memberIds)

        assertFalse(store.load("""[{"name":"no id"}]"""))
        assertTrue(store.all().isEmpty())
    }

    @Test
    fun aCorruptFileLoadsAsEmptyAndReturnsFalse() {
        val store = CustomThemes()
        store.createManual("A")
        assertFalse(store.load("{ not json"))
        assertTrue(store.all().isEmpty())
    }

    // --- the engine overlay ---

    @Test
    fun aManualThemeIsAdditiveSoTheDigestStaysInItsAutomaticClusterToo() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("My theme")
        engine.addToCustomTheme(id, "3")

        val views = engine.themeViews()
        val custom = views.first { it.custom }
        assertEquals(setOf("3"), memberIds(custom))
        // Additive: the digest is still in an automatic theme as well.
        assertTrue(views.any { view -> !view.custom && memberIds(view).contains("3") })
    }

    @Test
    fun customThemesComeFirstAndADigestCanBeInSeveralOfThem() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val a = engine.createCustomTheme("Alpha")
        val b = engine.createCustomTheme("Beta")
        engine.addToCustomTheme(a, "3")
        engine.addToCustomTheme(b, "3")

        val views = engine.themeViews()
        assertTrue(views[0].custom)
        assertTrue(views[1].custom)
        assertTrue(memberIds(views.first { it.signature == a }).contains("3"))
        assertTrue(memberIds(views.first { it.signature == b }).contains("3"))
    }

    @Test
    fun aManualMembershipSurvivesReclusteringAndDropsAnUnresolvedMember() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomTheme("My theme")
        engine.addToCustomTheme(id, "3")

        engine.load(sampleDigests().reversed())
        assertEquals(setOf("3"), memberIds(engine.themeViews().first { it.custom }))

        engine.load(sampleDigests().filterNot { it.id == "3" })
        assertTrue(memberIds(engine.themeViews().first { it.custom }).isEmpty())
    }

    @Test
    fun creatingAThemeWithAFirstMemberAddsBoth() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createCustomThemeWith("Reading", "3")
        val theme = engine.customThemes.all().single()
        assertEquals(id, theme.id)
        assertEquals(listOf("3"), theme.memberIds)
    }

    @Test
    fun creatingAThemeWithAFirstMemberIsOneRollbackSoAFailedSaveLeavesNothing() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val result =
            engine.customThemes.saveOrRollback({ false }) {
                engine.createCustomThemeWith("Reading", "3")
            }
        assertFalse(result.saved)
        // Neither the theme nor its first member survives the failed save.
        assertTrue(engine.customThemes.all().isEmpty())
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
    fun aSavedSearchThemeHoldsItsLiveMatchesMinusExclusions() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createSearchTheme("Gardens", "gardening")

        val matched = engine.themeViews().first { it.signature == id }
        assertEquals("gardening", matched.query)
        assertEquals(setOf("3", "4"), memberIds(matched))

        // Excluding a match drops it from the live results and keeps the rest, and
        // the view carries the exclusion so the UI can offer to add it back.
        engine.removeFromCustomTheme(id, "3")
        val afterExclude = engine.themeViews().first { it.signature == id }
        assertEquals(setOf("4"), memberIds(afterExclude))
        assertEquals(listOf("3"), afterExclude.excludedIds)
    }

    @Test
    fun excludingASavedSearchMatchAndAddingItBackRestoresIt() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createSearchTheme("Gardens", "gardening")

        engine.removeFromCustomTheme(id, "3") // exclude
        assertEquals(setOf("4"), memberIds(engine.themeViews().first { it.signature == id }))

        engine.addToCustomTheme(id, "3") // add back
        assertEquals(setOf("3", "4"), memberIds(engine.themeViews().first { it.signature == id }))
    }

    @Test
    fun aSavedSearchThemePicksUpNewMatchesAfterAReload() {
        val engine = DigestEngine().apply { load(sampleDigests()) }
        val id = engine.createSearchTheme("Gardens", "gardening")
        assertEquals(setOf("3", "4"), memberIds(engine.themeViews().first { it.signature == id }))

        engine.load(sampleDigests() + digest("5", "gardening in raised beds"))
        assertEquals(setOf("3", "4", "5"), memberIds(engine.themeViews().first { it.signature == id }))
    }

    private fun memberIds(view: ThemeView): Set<String> = view.cluster.members.mapTo(HashSet()) { it.id }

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
