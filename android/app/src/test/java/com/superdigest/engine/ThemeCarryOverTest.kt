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
            emptyMap<String, String>(),
            ThemeCarryOver.moves(listOf(saved("old", "1", "2")), listOf(cluster("a", "1"), cluster("b", "2"))),
        )
    }

    @Test
    fun leavesASignatureThatIsStillInUse() {
        val after = listOf(cluster("old", "3"), cluster("new", "1", "2"))
        assertEquals(emptyMap<String, String>(), ThemeCarryOver.moves(listOf(saved("old", "1", "2")), after))
    }

    @Test
    fun skipsSignaturesThatCannotTellThemesApart() {
        val none = emptyMap<String, String>()
        // Two old themes under one signature, two new ones, and the empty one of an unnamed theme.
        assertEquals(none, ThemeCarryOver.moves(listOf(saved("old", "1"), saved("old", "2")), listOf(cluster("new", "1"))))
        assertEquals(none, ThemeCarryOver.moves(listOf(saved("old", "1")), listOf(cluster("new", "1"), cluster("new", "2"))))
        assertEquals(none, ThemeCarryOver.moves(listOf(saved("old", "1")), listOf(cluster("", "1"))))
    }

    @Test
    fun movesNamesAndPins() {
        val decisions = ThemeDecisions()
        decisions.rename("old", "Mine")
        decisions.pin("old", true)
        decisions.pin("other", true)
        assertTrue(decisions.move(mapOf("old" to "new")))
        assertEquals("Mine", decisions.nameOf("new"))
        assertNull(decisions.nameOf("old"))
        assertTrue(decisions.isPinned("new"))
        assertFalse(decisions.isPinned("old"))
        assertTrue(decisions.isPinned("other"))
        assertFalse(decisions.move(mapOf("unknown" to "x")))
        assertFalse(decisions.move(emptyMap()))
    }

    @Test
    fun aChoiceAlreadyMadeUnderTheNewSignatureWins() {
        val decisions = ThemeDecisions()
        decisions.rename("old", "Old name")
        decisions.rename("new", "New name")
        decisions.move(mapOf("old" to "new"))
        assertEquals("New name", decisions.nameOf("new"))
    }

    @Test
    fun aMergedThemeKeepsItsNameWhenItsSmallestSignatureChanges() {
        val decisions = ThemeDecisions()
        decisions.rename("b", "Part")
        decisions.merge("a", "b")
        decisions.rename("a", "Whole")
        decisions.pin("a", true)
        // "a" was the group's identity; once re-keyed, "c" is.
        decisions.move(mapOf("a" to "z", "b" to "c"))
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
        named.move(mapOf("a" to "z"))
        assertEquals("b", named.rootOf("z"))
        assertEquals("Whole", named.nameOf("b"))
        assertNull(named.nameOf("z"))

        // A merged theme with no name or pin of its own does not pick up the part's.
        val plain = ThemeDecisions()
        plain.rename("b", "Part")
        plain.pin("b", true)
        plain.merge("a", "b")
        plain.move(mapOf("a" to "z"))
        assertNull(plain.nameOf("b"))
        assertFalse(plain.isPinned("b"))
    }

    @Test
    fun replayingAMoveChangesNothing() {
        val decisions = ThemeDecisions()
        decisions.merge("a", "b")
        decisions.rename("a", "Whole")
        val moves = mapOf("a" to "z", "b" to "c")
        assertTrue(decisions.move(moves))
        assertFalse(decisions.move(moves))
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
        decisions.move(mapOf("b" to "c"))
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
        assertFalse(engine.themeChoicesNeedPersist())
        assertEquals("Ma mémoire", engine.themeChoices.nameOf(memory))
    }
}
