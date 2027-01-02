package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** What a theme is called and which digests it gathers, for collections that are not in English. */
class ThemeNamingTest {
    private fun digests(vararg texts: String): List<Digest> =
        texts.mapIndexed { index, text ->
            Digest(
                id = "${index + 1}",
                text = text,
                comment = "",
                provenance = Provenance(SourceType.NOTE, "Note/$index.note", null, "x"),
                createdAt = 0,
                modifiedAt = 0,
                hasHandwriting = false,
            )
        }

    private fun themesOf(digests: List<Digest>): List<Cluster> = DigestClusterer(digests, DigestSimilarity(digests)).cluster()

    private fun List<Cluster>.holding(id: String): Cluster = single { theme -> theme.members.any { it.id == id } }

    private fun wordsOf(theme: Cluster): Set<String> = Tokenizer.words(theme.label).toSet()

    private val french =
        digests(
            "Il faut que la mémoire de travail soit entraînée",
            "La mémoire de travail est la clé de la concentration",
            "Ce que la mémoire de travail ne peut pas retenir",
            "Les tomates de la serre ont besoin de soleil",
            "Il ne faut pas que les tomates de la serre gèlent",
            "La récolte des tomates de la serre est pour juillet",
        )

    @Test
    fun namesFrenchThemesByTheirSubject() {
        val themes = themesOf(french)
        assertTrue(themes.holding("1").label, "mémoire" in wordsOf(themes.holding("1")))
        assertTrue(themes.holding("4").label, "tomates" in wordsOf(themes.holding("4")))
        themes.forEach { theme ->
            val named = wordsOf(theme) + theme.keywords
            assertEquals(theme.label, emptySet<String>(), named intersect FillerWords.FRENCH.all)
        }
    }

    @Test
    fun groupsFrenchDigestsBySubject() {
        val groups = themesOf(french).map { theme -> theme.members.map { it.id }.toSet() }.toSet()
        assertEquals(setOf(setOf("1", "2", "3"), setOf("4", "5", "6")), groups)
    }

    @Test
    fun fillerAloneNeverConnectsTwoPassages() {
        val unrelated = digests("Il faut que la mémoire de travail progresse", "Il faut que la serre de tomates chauffe")
        assertUnconnected(unrelated)
        // Here French and Spanish share every unmistakable sign.
        assertUnconnected(digests("Des conseils pour la vie de famille", "Des outils pour la gestion de projet"))
    }

    private fun assertUnconnected(unrelated: List<Digest>) {
        val similarity = DigestSimilarity(unrelated)
        assertEquals(0.0, similarity.similarity(unrelated[0], unrelated[1]), 0.0)
        assertTrue(similarity.related(unrelated[0]).isEmpty())
        assertEquals(2, themesOf(unrelated).size)
    }

    @Test
    fun aPassageOfNothingButFillerIsUnclassified() {
        assertEquals("Unclassified", themesOf(digests("de la que les")).single().label)
    }

    @Test
    fun anEnglishThemeKeepsAWordThatIsFillerInFrench() {
        val mixed = digests(*french.map { it.text }.toTypedArray(), "Pour the batter in the pan", "Pour the batter and wait")
        assertEquals("Pour Batter", themesOf(mixed).holding("7").label)
    }

    // Polish has no filler list, so "się" and "jest" reach naming. Two subjects, and
    // the filler is in every digest.
    private val polish =
        digests(
            "pamięć się jest robocza to",
            "to pamięć się jest robocza trening",
            "pamięć się jest robocza sen",
            "pamięć się jest robocza uwaga",
            "pamięć się jest robocza nauka",
            "pomidory się jest szklarnia na",
            "pomidory się jest szklarnia słońce",
            "pomidory się jest szklarnia woda",
            "pomidory się jest szklarnia lato",
            "pomidory się jest szklarnia zbiory",
        )

    @Test
    fun aWordTheWholeCollectionUsesDoesNotNameAThemeInAnUnlistedLanguage() {
        val memory = polish.take(5)
        val similarity = DigestSimilarity(polish)
        assertEquals(setOf("się", "jest"), similarity.commonBeyond(memory))
        // The fallback keywords and the recurring phrase both have to hold back.
        val themes = themesOf(polish)
        themes.forEach { theme ->
            assertFalse(theme.label, "się" in wordsOf(theme))
            assertFalse(theme.label, "jest" in wordsOf(theme))
            assertFalse("się" in theme.keywords)
        }
    }

    @Test
    fun aFrequentWordStillNamesThemesInAListedLanguage() {
        // "data" is in every digest, here and outside each theme, but it is a real word.
        val lake = List(5) { "the data lake storage is for all of the teams" }
        val privacy = List(5) { "the data privacy law is about what you can do" }
        val themes = themesOf(digests(*(lake + privacy).toTypedArray()))
        assertTrue(themes.holding("1").label, "data" in wordsOf(themes.holding("1")))
    }

    @Test
    fun aSingleSubjectStillNamesItsOwnTheme() {
        // No filler list applies and "ogród" is in every digest, but it is what the
        // whole collection is about, so the name keeps it.
        val garden = digests("ogród róże", "ogród tulipany", "ogród trawnik", "ogród żywopłot", "ogród warzywa", "ogród zioła")
        val theme = themesOf(garden).single()
        assertTrue(theme.label, "ogród" in wordsOf(theme))
    }

    @Test
    fun aWordFrequentOnlyBecauseItsThemeIsLargeIsNotHeldBack() {
        // "ogród" is in most of the collection, but never outside its own theme.
        val garden = List(7) { "ogród" }
        val other = listOf("pamięć", "sen", "uwaga", "nauka", "trening")
        val all = digests(*(garden + other).toTypedArray())
        assertEquals(emptySet<String>(), DigestSimilarity(all).commonBeyond(all.take(7)))
        assertEquals("Ogród", themesOf(all).holding("1").label)
    }

    @Test
    fun aThemeWithOnlyCommonWordsStillGetsAName() {
        val all = digests("się", "się", "się", "się", "się", "się", "się pomidory", "się szklarnia")
        val similarity = DigestSimilarity(all)
        // Above every similarity, so each digest stays alone and has only "się".
        val themes = DigestClusterer(all, similarity, edgeThreshold = 2.0).cluster()
        assertEquals("Się", themes.holding("1").label)
        assertEquals("Pomidory", themes.holding("7").label)
    }

    @Test
    fun searchStillFindsDigestsByTheFillerThatThemesIgnore() {
        val engine = DigestEngine().apply { load(french) }
        assertEquals(french.map { it.id }.toSet(), engine.search("la").map { it.digest.id }.toSet())
        assertEquals(setOf("6"), engine.search("pour").map { it.digest.id }.toSet())
        assertEquals(setOf("1", "5"), engine.search("faut").map { it.digest.id }.toSet())
    }
}
