package com.superdigest.engine

/**
 * Filler words ("de la", "und", "que") for the languages SuperDigest knows besides
 * English, whose list lives in [Tokenizer]. These shape themes and related digests
 * only; search never reads them (see [DiscoveryTerms]). Written the way [Tokenizer]
 * splits text: lower case, no apostrophes ("qu'il" arrives as "qu" and "il") and no
 * single letters.
 */
internal enum class FillerWords(
    words: String,
    /** English stop words that are ordinary nouns here, and so are kept: "le but" is the goal. */
    val meaningful: Set<String> = emptySet(),
) {
    FRENCH(
        """
        afin ai ainsi alors après au aucun aucune aujourd auquel aurait aussi autre autres aux avaient avais avait
        avant avec avez avoir avons ayant beaucoup bien car ce ceci cela celle celles celui cependant ces cet cette
        ceux chaque chez ci comme comment contre dans de depuis des desquels devait devant doit doivent donc dont du
        duquel dès elle elles en encore entre es est et eu eux faire fait faudrait faut font hors hui ici il ils
        jamais je jusqu jusque la laquelle le lequel les lesquelles lesquels leur leurs lors lorsqu lorsque lui là ma
        mais me mes moi moins mon même mêmes ne ni non nos notre nous nôtre on ont or ou où par parce parmi pas
        pendant peu peut peuvent plus plusieurs plutôt pour pourquoi pourtant pouvait pouvoir près puis puisqu
        puisque qu quand que quel quelle quelles quelque quelques quels qui quoi sa sans se selon sera serait seront
        ses si sien soi soient soit sommes son sont sous souvent suis sur ta tandis tant te tel telle telles tels tes
        toi ton toujours tous tout toute toutes trop très tu un une vers voici voilà vos votre vous ça étaient étais
        était étant étions été êtes être
        """,
        meaningful = setOf("but", "an", "as", "if"),
    ),
    SPANISH(
        """
        además ahora al algo alguna algunas alguno algunos ante antes aquel aquella aquellas aquello aquellos aquí
        así aunque aún bajo bien cada casi como con contra cual cuales cualquier cualquiera cuando cuya cuyo cuál
        cuándo cómo de debe deben del desde donde dos durante dónde el ella ellas ello ellos en entonces entre era
        eran eres es esa esas ese eso esos esta estaba estado estar estas este esto estos estoy está están fue fuera
        fueron ha haber había habían hace hacer hacia han has hasta hay he hubo incluso la las le les lo los me
        mediante mi mientras mis mucho muchos muy más mí nada ni no nos nosotros nuestra nuestras nuestro nuestros
        nunca otra otras otro otros para pero poco podía por porque pueda puede pueden pues que quien quienes quién
        qué se sea sean según ser será si sido siempre sin sino sobre solo son soy su sus sí sólo también tampoco tan
        tanto te tenemos tener tengo tenía ti tiene tienen toda todas todavía todo todos tras tu tus tú un una unas
        uno unos usted ustedes ya yo él
        """,
        meaningful = setOf("once"),
    ),
    GERMAN(
        """
        aber alle allem allen aller alles als also am an ander andere anderen anderer anderes auch auf aus bei beim
        bereits bin bis bist da dabei dadurch dafür dagegen daher damit dann daran darauf daraus darf darin darüber
        das dass davon dazu daß dein deine dem den denen denn dennoch der deren des deshalb dessen dich die dies
        diese diesem diesen dieser dieses dir doch dort du durch ein eine einem einen einer eines einige er es etwa
        etwas euch euer für gegen gibt hab habe haben hat hatte hatten hier hin hinter hätte hätten ich ihm ihn ihnen
        ihr ihre ihrem ihren ihrer im immer in indem ins ist ja jede jedem jeden jeder jedes jedoch jene jetzt kann
        kein keine keinem keinen keiner konnte konnten können könnte machen man mehr mein meine mich mir mit muss
        musste mussten muß müssen nach nicht nichts noch nun nur ob oder ohne schon sehr sein seine seinem seinen
        seiner seit selbst sich sie sind so sogar solche soll sollen sollte sondern sonst sowie um und uns unser
        unsere unter viel viele vom von vor war waren warum was weder weil welche welcher welches wenn wer werde
        werden wie wieder will wir wird wo wollen wollte worden wurde wurden während wäre wären würde zu zum zur zwar
        zwischen über
        """,
        meaningful = setOf("all"),
    ),
    ITALIAN(
        """
        abbiamo ad agli ai al alcune alcuni all alla alle allo allora altra altre altri altro anche ancora anzi avere
        aveva ben bene che chi ci cioè ciò coi col come con contro così cui da dagli dai dal dall dalla dalle dallo
        degli dei del dell della delle dello dentro deve devono di dopo dove due dunque durante ed era erano essere
        fa fare fino fra gli ha hai hanno ho il in infatti inoltre invece io la le lei li lo loro lui ma mai me
        mentre mi mia mie miei mio molta molte molti molto ne negli nei nel nell nella nelle nello nessun nessuna noi
        non nostra nostre nostri nostro nulla ogni oltre ora per perché però più poco poi possono pur può qual
        qualche quale quali qualsiasi quando quanto quegli quei quel quella quelle quelli quello questa queste questi
        questo qui quindi sarà se sei sempre senza si sia siamo siano sono sopra sotto sta stata stati su sua sue
        sugli sui sul sulla sulle suo suoi tra tu tutta tutte tutti tutto un una uno verso vi voi
        """,
        meaningful = setOf("once"),
    ),
    PORTUGUESE(
        """
        agora ainda algum alguma algumas alguns ali além ante antes ao aos apenas aquela aquelas aquele aqueles
        aquilo as assim até bem cada com como contra contudo cuja cujo da das de dela delas dele deles depois desde
        dessa desse desta deste deve devem do dos durante ela elas ele eles em embora enquanto entre então era eram
        essa essas esse esses esta estar estas estava este estes está estão eu foi foram havia há isso isto já lhe
        lhes lo logo mais mas me mediante menos mesma mesmas mesmo mesmos meu meus minha minhas muita muitas muito
        muitos na nas nem nenhum nenhuma nessa nesse nesta neste no nos nossa nossas nosso nossos num numa nunca não
        nós onde os ou outra outras outro outros para pela pelas pelo pelos pode podem pois por porque porém quais
        qual qualquer quando quanto que quem se seja sejam sem sempre sendo ser será seu seus sido sob sobre sua suas
        são só também tem ter teve tinha toda todas todo todos tu tudo tão têm um uma umas uns você vocês às
        """,
    ),
    DUTCH(
        """
        aan al alle alleen allemaal als altijd andere ben bij binnen daar daarom dan dat de deze die dit doen door
        dus echter een eens elk elke en enkele er ergens geen geweest haar had hadden heb hebben heeft hem het hier
        hij hoe hoewel hun iets ik in is ja je jij jou jouw jullie kan kon kunnen maar me meer men met mij mijn moet
        moeten mogen na naar niet niets nog nooit nu of om omdat onder ons onze ook op over reeds sinds sommige
        steeds te tegen tijdens toch toen tot tussen uit uw van vanaf veel voor waar waarom wanneer want waren was
        wat we wel welke werd werden wie wij wil worden wordt zal ze zeer zelf zich zij zijn zo zoals zonder zou
        zouden
        """,
    ),
    ;

    /** Every filler word of the language. */
    val all: Set<String> = words.trim().split(WHITESPACE).toSet()

    /**
     * The filler that gives the language away: words that are neither English filler
     * nor ordinary English words, so an English passage about pouring, a war or a son
     * is never read as French or German.
     */
    val telling: Set<String> by lazy { all.filterNot { it in Tokenizer.STOP_WORDS || it in ENGLISH_LOOKALIKES }.toSet() }
}

private val WHITESPACE = Regex("\\s+")

// Filler in some language above that is also an English word, name or acronym.
private val ENGLISH_LOOKALIKES: Set<String> =
    """
    ad agora ai al ali allen als ante aus autre aux ben bene bin bis car ces cet chi ci com come comment con contra
    da dagli dal dall dan das dei dell dem den die dies dir dit door dos dove due ed elk ella em encore er era esa
    eso est eu fa fare font fra ha haar hab hai han hat hay hem hier hin hoe hun ins io ist kan las lei li lo logo
    los ma man mas men mes met mi mia mir mis mit molto mon mucho muss na nach nada nas nell nog noi non nos nu num
    nun ob om ons op ora os par para pas pendant per plus poco poi pour pur reeds sans sea sean sei seine sem ser
    sera ses si sia sie sin sob solo son sous soy sta steeds sue sur são ta tan tel tem ter tes ti todo ton tot tout
    tra tu um uma un uno uns van verso vi vor vos want war waren wat wel wie wil wo ya yo ze
    """.trim().split(WHITESPACE).toSet()
