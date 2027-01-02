package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeCarryOverTest {
    private fun digest(
        id: String,
        text: String = "text $id",
    ): Digest =
        Digest(
            id = id,
            text = text,
            comment = "",
            provenance = Provenance(SourceType.NOTE, "Note/$id.note", null, "x"),
            createdAt = 0,
            modifiedAt = 0,
            hasHandwriting = false,
        )

    private fun saved(
        signature: String,
        vararg ids: String,
    ) = SavedTheme(signature, ids.toSet())

    private fun cluster(
        keyword: String,
        vararg ids: String,
    ) = Cluster(keyword, listOf(keyword).filter { it.isNotEmpty() }, "", ids.map { digest(it) })

    @Test
    fun followsAThemeWhoseMembersAreTheSame() {
        assertEquals(mapOf("old" to "new"), ThemeCarryOver.moves(listOf(saved("old", "1", "2")), listOf(cluster("new", "1", "2"))))
    }

    @Test
    fun followsAThemeThatMostlyStayedTogetherButNotOneThatSplit() {
        val before = listOf(saved("old", "1", "2", "3"))
        assertEquals(mapOf("old" to "new"), ThemeCarryOver.moves(before, listOf(cluster("new", "1", "2", "3", "4"))))
        assertEquals(
            emptyMap<String, String?>(),
            ThemeCarryOver.moves(listOf(saved("old", "1", "2")), listOf(cluster("a", "1"), cluster("b", "2"))),
        )
    }

    @Test
    fun followsTheDigestsEvenWhenAnotherThemeTakesTheOldKeywords() {
        val after = listOf(cluster("old", "3"), cluster("new", "1", "2"))
        assertEquals(mapOf("old" to "new"), ThemeCarryOver.moves(listOf(saved("old", "1", "2")), after))
    }

    @Test
    fun twoThemesCanTradeKeywords() {
        val before = listOf(saved("a", "1", "2"), saved("b", "3", "4"))
        val after = listOf(cluster("b", "1", "2"), cluster("a", "3", "4"))
        assertEquals(mapOf("a" to "b", "b" to "a"), ThemeCarryOver.moves(before, after))
    }

    @Test
    fun aSplitThemeDoesNotLeaveItsChoicesToAStranger() {
        val after = listOf(cluster("x", "1"), cluster("y", "2"), cluster("old", "3"))
        assertEquals(mapOf("old" to null), ThemeCarryOver.moves(listOf(saved("old", "1", "2")), after))
        // It keeps them while the theme with its keywords still holds some of its digests,
        val partly = listOf(cluster("x", "1"), cluster("old", "2", "3", "4"))
        assertEquals(emptyMap<String, String?>(), ThemeCarryOver.moves(listOf(saved("old", "1", "2")), partly))
        // and when none of its digests are in this collection at all.
        assertEquals(emptyMap<String, String?>(), ThemeCarryOver.moves(listOf(saved("old", "8", "9")), after))
    }

    @Test
    fun aThemeWhoseKeywordsWereTakenOverLosesItsClaimToThem() {
        val before = listOf(saved("a", "1", "2", "3"), saved("b", "4", "5"))
        val after = listOf(cluster("b", "1", "2", "3", "4"), cluster("c", "5"))
        assertEquals(mapOf("a" to "b", "b" to null), ThemeCarryOver.moves(before, after))
    }

    @Test
    fun clustersWithTheSameKeywordsAreFollowedAsTheOneThemeTheyAreShownAs() {
        val before = listOf(saved("old", "1"), saved("old", "2"))
        assertEquals(mapOf("old" to "new"), ThemeCarryOver.moves(before, listOf(cluster("new", "1", "2"))))
        assertEquals(
            mapOf("old" to "new"),
            ThemeCarryOver.moves(listOf(saved("old", "1", "2")), listOf(cluster("new", "1"), cluster("new", "2"))),
        )
    }

    private fun ThemeDecisions.moveAll(moves: Map<String, String?>): Boolean = move(moves, alignedTo, "next")

    @Test
    fun movesNamesAndPins() {
        val decisions = ThemeDecisions()
        decisions.rename("old", "Mine")
        decisions.pin("old", true)
        decisions.pin("other", true)
        assertTrue(decisions.moveAll(mapOf("old" to "new")))
        assertEquals("Mine", decisions.nameOf("new"))
        assertNull(decisions.nameOf("old"))
        assertTrue(decisions.isPinned("new"))
        assertFalse(decisions.isPinned("old"))
        assertTrue(decisions.isPinned("other"))
        assertFalse(decisions.moveAll(mapOf("unknown" to "x")))
    }

    @Test
    fun theThemesOwnChoicesReplaceOnesLeftUnderItsNewKeywordsLongAgo() {
        val decisions = ThemeDecisions()
        decisions.rename("old", "Mine")
        decisions.rename("new", "Left over")
        decisions.pin("new", true)
        decisions.moveAll(mapOf("old" to "new"))
        assertEquals("Mine", decisions.nameOf("new"))
        assertFalse(decisions.isPinned("new"))
    }

    @Test
    fun tradedKeywordsTradeTheirChoicesAndAGoneThemeDropsThem() {
        val decisions = ThemeDecisions()
        decisions.rename("a", "A")
        decisions.rename("b", "B")
        decisions.pin("b", true)
        decisions.rename("gone", "Gone")
        decisions.merge("gone", "stays")
        decisions.moveAll(mapOf("a" to "b", "b" to "a", "gone" to null))
        assertEquals("A", decisions.nameOf("b"))
        assertEquals("B", decisions.nameOf("a"))
        assertTrue(decisions.isPinned("a"))
        assertFalse(decisions.isPinned("b"))
        assertNull(decisions.nameOf("gone"))
        // One part left is no longer a merge; what remains keeps the name it was shown by.
        assertNull(decisions.groupOf("stays"))
        assertEquals("Gone", decisions.nameOf("stays"))
    }

    @Test
    fun aMergeWhosePartsAreAllGoneIsGone() {
        val decisions = ThemeDecisions()
        decisions.merge("a", "b")
        decisions.moveAll(mapOf("a" to null, "b" to null))
        assertNull(decisions.groupOf("a"))
    }

    @Test
    fun aMergedThemeKeepsItsNameWhenItsSmallestSignatureChanges() {
        val decisions = ThemeDecisions()
        decisions.rename("b", "Part")
        decisions.merge("a", "b")
        decisions.rename("a", "Whole")
        decisions.pin("a", true)
        // "a" was the group's identity; once re-keyed, "c" is.
        decisions.moveAll(mapOf("a" to "z", "b" to "c"))
        assertEquals(setOf("c", "z"), decisions.groupOf("z"))
        assertEquals("c", decisions.rootOf("z"))
        assertEquals("Whole", decisions.nameOf("c"))
        assertTrue(decisions.isPinned("c"))
    }

    @Test
    fun aMergedThemesNameAndPinReplaceTheOnesAPartHadBefore() {
        // "b" was named and pinned before the merge, and keeps its signature while "a",
        // the group's identity, is re-keyed past it.
        val named = ThemeDecisions()
        named.rename("b", "Part")
        named.merge("a", "b")
        named.rename("a", "Whole")
        named.moveAll(mapOf("a" to "z"))
        assertEquals("b", named.rootOf("z"))
        assertEquals("Whole", named.nameOf("b"))
        assertNull(named.nameOf("z"))

        // A merged theme with no name or pin of its own does not pick up the part's.
        val plain = ThemeDecisions()
        plain.rename("b", "Part")
        plain.pin("b", true)
        plain.merge("a", "b")
        plain.moveAll(mapOf("a" to "z"))
        assertNull(plain.nameOf("b"))
        assertFalse(plain.isPinned("b"))
    }

    @Test
    fun aMoveIsNeverAppliedTwice() {
        // The choices were saved, then the app died before the new clusters were, so the
        // next launch works the same trade out again from the old ones.
        val decisions = ThemeDecisions()
        decisions.rename("a", "A")
        val trade = mapOf("a" to "b", "b" to "a")
        assertTrue(decisions.move(trade, "before", "after"))
        val relaunched = ThemeDecisions().apply { load(decisions.toJson()) }
        assertEquals("after", relaunched.alignedTo)
        assertFalse(relaunched.move(trade, "before", "after"))
        assertEquals("A", relaunched.nameOf("b"))
    }

    @Test
    fun aRenameFollowsItsThemeWhenRemovingADigestChangesTheKeywords() {
        val engine = DigestEngine()
        engine.load(
            listOf(
                digest("1", "zebra zebra zebra stripes savanna grass"),
                digest("2", "stripes savanna grass"),
                digest("3", "stripes savanna grass"),
                digest("4", "stripes savanna grass"),
            ),
        )
        val before = engine.themeViews().single()
        assertTrue("zebra" in before.cluster.keywords)
        engine.themeChoices.rename(before.signature, "Mine")
        engine.hide("1")
        val after = engine.themeViews().single()
        assertFalse("zebra" in after.cluster.keywords)
        assertEquals("Mine", after.cluster.label)
    }

    @Test
    fun aMergeHoldsWhenOnlyOnePartIsReKeyed() {
        val decisions = ThemeDecisions()
        decisions.merge("a", "b")
        decisions.merge("x", "y")
        decisions.rename("a", "Whole")
        decisions.moveAll(mapOf("b" to "c"))
        assertEquals(setOf("a", "c"), decisions.groupOf("c"))
        assertEquals("Whole", decisions.nameOf("a"))
        assertEquals(setOf("x", "y"), decisions.groupOf("x"))
    }

    // What the previous version saved: the same digests, grouped the same way, but
    // keyed by the filler words it took for keywords.
    private val digests =
        listOf(
            digest("1", "La mémoire de travail est la clé"),
            digest("2", "Il faut que la mémoire de travail progresse"),
            digest("3", "Les tomates de la serre ont soif"),
            digest("4", "Il faut que les tomates de la serre poussent"),
        )
    private val oldSnapshot =
        ClusterSnapshot.encode(
            "1:1:0.0:previous-version",
            listOf(
                Cluster("De La", listOf("de", "la", "mémoire"), "", digests.take(2)),
                Cluster("De La", listOf("de", "la", "serre"), "", digests.drop(2)),
            ),
        )
    private val memory = listOf("de", "la", "mémoire").joinToString("\u0000")
    private val tomatoes = listOf("de", "la", "serre").joinToString("\u0000")

    @Test
    fun anUpgradeKeepsARenamedAndPinnedTheme() {
        val engine = DigestEngine()
        engine.themeChoices.rename(memory, "Ma mémoire")
        engine.themeChoices.pin(tomatoes, true)
        engine.load(digests)
        assertFalse(engine.restoreClusters(oldSnapshot))
        assertFalse(engine.themeChoicesNeedPersist())

        val views = engine.themeViews()

        val renamed = views.single { view -> view.cluster.members.any { it.id == "1" } }
        assertEquals("Ma mémoire", renamed.cluster.label)
        assertFalse("de" in renamed.cluster.keywords)
        assertTrue(views.single { view -> view.cluster.members.any { it.id == "3" } }.pinned)
        assertTrue(engine.themeChoicesNeedPersist())
        engine.markThemeChoicesPersisted()
        assertFalse(engine.themeChoicesNeedPersist())

        // The next launch reads back the saved choices and the new snapshot.
        val relaunched = DigestEngine()
        relaunched.themeChoices.load(engine.themeChoices.toJson())
        relaunched.load(digests)
        assertTrue(relaunched.restoreClusters(engine.clusterSnapshot()))
        assertEquals(views, relaunched.themeViews())
    }

    @Test
    fun themesSavedByThePreviousVersionAreRebuiltEvenWhenTheDigestsAreTheSame() {
        val engine = DigestEngine().apply { load(digests) }
        // The key version 1.1.0 wrote for this very collection: schema 1, algorithm 1.
        val previousKey = "1:1:" + engine.clusterKey().split(":", limit = 3).last()
        val stale = ClusterSnapshot.encode(previousKey, listOf(Cluster("De La", listOf("de", "la"), "", digests)))
        assertFalse(engine.restoreClusters(stale))
        assertFalse(engine.themeViews().any { it.cluster.label == "De La" })
    }

    @Test
    fun anUpgradeShowsTheNameAndPinOnTheSameDigestsWhenTheKeywordsGoToAnotherTheme() {
        val engine = DigestEngine().apply { load(digests) }
        // Last version, the memory theme went by the keywords the tomato theme has now.
        val tomatoKeywords = engine.clusters().single { theme -> theme.members.any { it.id == "3" } }.keywords
        val snapshot =
            ClusterSnapshot.encode(
                "1:1:0.0:previous-version",
                listOf(Cluster("x", tomatoKeywords, "", digests.take(2)), Cluster("y", listOf("y"), "", digests.drop(2))),
            )
        val upgraded = DigestEngine()
        val signature = tomatoKeywords.joinToString("\u0000")
        upgraded.themeChoices.rename(signature, "Ma mémoire")
        upgraded.themeChoices.pin(signature, true)
        upgraded.load(digests)
        assertFalse(upgraded.restoreClusters(snapshot))

        val views = upgraded.themeViews()

        val memoryTheme = views.single { view -> view.cluster.members.any { it.id == "1" } }
        assertEquals("Ma mémoire", memoryTheme.cluster.label)
        assertTrue(memoryTheme.pinned)
        val tomatoTheme = views.single { view -> view.cluster.members.any { it.id == "3" } }
        assertFalse(tomatoTheme.cluster.label == "Ma mémoire")
        assertFalse(tomatoTheme.pinned)
    }

    @Test
    fun anUpgradeKeepsAMergedTheme() {
        val engine = DigestEngine()
        engine.themeChoices.merge(memory, tomatoes)
        engine.themeChoices.rename(engine.themeChoices.rootOf(memory), "Tout")
        engine.load(digests)
        engine.restoreClusters(oldSnapshot)
        val view = engine.themeViews().single()
        assertTrue(view.merged)
        assertEquals("Tout", view.cluster.label)
    }

    @Test
    fun aCorruptSnapshotMovesNothing() {
        val engine = DigestEngine()
        engine.themeChoices.rename(memory, "Ma mémoire")
        engine.load(digests)
        assertFalse(engine.restoreClusters("{not json"))
        engine.themeViews()
        assertEquals("Ma mémoire", engine.themeChoices.nameOf(memory))
    }
}
