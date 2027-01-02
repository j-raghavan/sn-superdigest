package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DiscoveryTermsTest {
    private fun unchanged(text: String) = assertEquals(Tokenizer.tokenize(text), DiscoveryTerms.of(text))

    @Test
    fun dropsTheFillerOfEachKnownLanguage() {
        val passages =
            mapOf(
                "Il ne faut pas que la mémoire de travail soit saturée" to listOf("mémoire", "travail", "saturée"),
                "La memoria de trabajo no debe estar saturada por los detalles" to
                    listOf("memoria", "trabajo", "saturada", "detalles"),
                "Das Gedächtnis darf nicht mit den Details überlastet werden" to
                    listOf("gedächtnis", "details", "überlastet"),
                "La memoria di lavoro non deve essere saturata dai dettagli" to
                    listOf("memoria", "lavoro", "saturata", "dettagli"),
                "A memória não pode ficar saturada com os detalhes" to
                    listOf("memória", "ficar", "saturada", "detalhes"),
                "Het geheugen mag niet worden overladen met de details" to
                    listOf("geheugen", "mag", "overladen", "details"),
            )
        passages.forEach { (text, expected) -> assertEquals(text, expected, DiscoveryTerms.of(text)) }
    }

    @Test
    fun splitsFrenchElisionsAwayFromTheirWord() {
        assertEquals(listOf("idée", "essentielle"), DiscoveryTerms.of("Qu'est-ce que l'idée essentielle ?"))
    }

    @Test
    fun oneUnmistakableWordIsEnoughInAShortPassage() {
        assertEquals(listOf("mémoire", "travail"), DiscoveryTerms.of("Mémoire de travail"))
    }

    @Test
    fun theLanguageWithMoreFillerWinsWhenRelatedOnesShareTheirSigns() {
        // "de" and "la" are Spanish too, but "pour" makes this French.
        assertEquals(listOf("gestion", "projet"), DiscoveryTerms.of("pour la gestion de projet"))
        assertEquals(listOf("conseils", "vie", "famille"), DiscoveryTerms.of("Des conseils pour la vie de famille"))
    }

    @Test
    fun anExactTieDropsOnlyWhatIsFillerInEveryTiedLanguage() {
        assertEquals(listOf("clave", "vida"), DiscoveryTerms.of("la clave de la vida"))
        // One word each way: "sur" is French filler, "para" Spanish.
        assertEquals(listOf("sur", "vida", "para"), DiscoveryTerms.of("de la sur vida para"))
    }

    @Test
    fun keepsEnglishWordsThatAreFillerElsewhere() {
        unchanged("Pour the batter slowly and let the pan heat")
        unchanged("Pour coffee on grounds")
        unchanged("The man will die in the war with his son")
        unchanged("EU and UN climate policy")
        listOf(
            "Comment on pull requests",
            "Original sin",
            "Tan leather",
            "Silver pendant",
            "Dell laptop battery",
            "DALL-E image prompts",
            "TEM images, graphene",
            "Reeds, marsh birds",
            "Leonardo da Vinci notebooks",
            "Allen was in an accident",
            "Seine was in flood",
            "Soy milk",
            "CI pipeline",
            "example.com",
            "OS kernel",
            "Ancient agora",
            "Die casting",
            "Hoe garden beds",
            "Sea level",
            "Car plus van",
        ).forEach { unchanged(it) }
    }

    @Test
    fun leavesAnAmbiguousPassageAsItWas() {
        // Only words that are English too, so nothing says which language this is.
        unchanged("pour son car")
        // As much English filler as French: no reading wins.
        unchanged("the vie que")
        unchanged("")
    }

    @Test
    fun oneSignIsNotEnoughBesideFillerSharedWithEnglish() {
        // "was" and "in" are both English and German, so "hinter" alone settles nothing.
        unchanged("Hinter was in flood")
        assertEquals(listOf("haus"), DiscoveryTerms.of("hinter dem haus ist was in"))
    }

    @Test
    fun anEnglishPassageQuotingAnotherLanguageIsUnchanged() {
        unchanged("The phrase de la is one of the most common in the book")
    }

    @Test
    fun fillerShareTellsAListedLanguageFromAnUnlistedOne() {
        val share = { text: String -> DiscoveryTerms.fillerShare(listOf(text)) }
        assertTrue(share("The memory of the work is the key to all of it") > 0.4)
        assertTrue(share("La mémoire de travail est la clé de la concentration") > 0.4)
        assertTrue(share("Pamięć robocza jest to zdolność do przechowywania informacji na krótki czas") < 0.2)
        assertEquals(0.0, share(""), 0.0)
    }

    @Test
    fun everyLookalikeIsExcludedFromTheSigns() {
        FillerWords.entries.forEach { language ->
            assertTrue(language.name, language.telling.isNotEmpty())
            assertFalse(language.name, language.telling.any { Tokenizer.isStopWord(it) })
        }
        assertTrue("pour" in FillerWords.FRENCH.all)
        assertFalse("pour" in FillerWords.FRENCH.telling)
    }
}
