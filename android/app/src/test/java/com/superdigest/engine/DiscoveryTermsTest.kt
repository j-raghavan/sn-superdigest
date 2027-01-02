package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DiscoveryTermsTest {
    private val french =
        listOf("Il faut que la mémoire de travail progresse", "Les tomates de la serre ont besoin de soleil")
    private val spanish = listOf("La memoria de los niños es para todos", "El cielo del sur está muy lejos de aquí")
    private val german = listOf("Das Gedächtnis ist nicht für alle gleich", "Die Tomaten und der Garten sind noch klein")

    private fun read(
        text: String,
        others: List<String> = emptyList(),
    ): List<String> = DiscoveryTerms(others + text).of(text)

    // Left as search sees it, whether it stands alone or among digests in other languages.
    private fun unchanged(text: String) =
        listOf(emptyList(), french, spanish, german).forEach { assertEquals(text, Tokenizer.tokenize(text), read(text, it)) }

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
        passages.forEach { (text, expected) -> assertEquals(text, expected, read(text)) }
    }

    @Test
    fun splitsFrenchElisionsAwayFromTheirWord() {
        assertEquals(listOf("idée", "essentielle"), read("Qu'est-ce que l'idée essentielle ?"))
    }

    @Test
    fun aSingleSignIsBelievedOnlyInACollectionThatHoldsTheLanguage() {
        assertEquals(listOf("mémoire", "travail"), read("Mémoire de travail", french))
        assertEquals(listOf("mémoire", "de", "travail"), read("Mémoire de travail"))
        // One French passage among many does not establish the language.
        assertEquals(listOf("la", "traffic"), read("LA traffic", List(40) { "the traffic is slow" } + french))
    }

    @Test
    fun aShortEnglishTitleKeepsANameOrAcronymThatIsFillerElsewhere() {
        unchanged("Haar wavelet transform")
        unchanged("noon EST")
        unchanged("CET and IST meeting times")
    }

    @Test
    fun keepsAWordThatIsFillerInEnglishButNotInTheLanguageOfThePassage() {
        assertEquals(listOf("but", "projet"), read("Le but du projet"))
        assertEquals(listOf("plan", "an"), read("Le plan de la et un an", french))
    }

    @Test
    fun dropsEnglishFillerFromATitleQuotedInAnotherLanguage() {
        assertEquals(listOf("livre", "art", "war"), read("Le livre The Art of War est dans la"))
    }

    @Test
    fun theLanguageWithMoreFillerWinsWhenRelatedOnesShareTheirSigns() {
        // "de" and "la" are Spanish too, but "pour" makes this French.
        assertEquals(listOf("gestion", "projet"), read("pour la gestion de projet"))
        assertEquals(listOf("conseils", "vie", "famille"), read("Des conseils pour la vie de famille"))
    }

    @Test
    fun theCollectionSettlesAPassageTwoLanguagesCouldClaim() {
        // "sur" is French filler, and "south" in Spanish.
        assertEquals(listOf("vida", "sur"), read("la vida de sur", spanish))
        assertEquals(listOf("vida"), read("la vida de sur", french))
    }

    @Test
    fun anExactTieDropsOnlyWhatIsFillerInEveryTiedLanguage() {
        assertEquals(listOf("clave", "vida"), read("la clave de la vida"))
        // One word each way: "sur" is French filler, "para" Spanish.
        assertEquals(listOf("sur", "vida", "para"), read("de la sur vida para"))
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
        assertEquals(listOf("haus"), read("hinter dem haus und der was in"))
    }

    @Test
    fun anEnglishPassageQuotingAnotherLanguageIsUnchanged() {
        unchanged("The phrase de la is one of the most common in the book")
    }

    @Test
    fun fillerShareTellsAListedLanguageFromAnUnlistedOne() {
        val share = { text: String -> DiscoveryTerms(listOf(text)).fillerShare(listOf(text)) }
        assertTrue(share("The memory of the work is the key to all of it") > 0.4)
        assertTrue(share("La mémoire de travail est la clé de la concentration") > 0.4)
        assertTrue(share("Pamięć robocza jest to zdolność do przechowywania informacji na krótki czas") < 0.2)
        assertEquals(0.0, share(""), 0.0)
    }

    @Test
    fun everyLookalikeIsExcludedFromTheSigns() {
        FillerWords.entries.forEach { language ->
            assertTrue(language.name, language.telling.isNotEmpty())
            assertFalse(language.name, language.telling.any { it in Tokenizer.STOP_WORDS })
        }
        assertTrue("pour" in FillerWords.FRENCH.all)
        assertFalse("pour" in FillerWords.FRENCH.telling)
    }
}
