package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class DigestEngineTest {
    @Test
    fun reportsSchemaVersionAndAnEmptyIndex() {
        val status = DigestEngine().status()
        assertEquals(DigestEngine.SCHEMA_VERSION, status.version)
        assertEquals(0, status.digestCount)
    }

    @Test
    fun importingABackupHoldsItsDigestsAndUpdatesTheCount() {
        val engine = DigestEngine()
        val backup =
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"one","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"two","sourcePath":"Note/b.note","creationTime":2}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            )

        val imported = engine.importBackup(backup)

        assertEquals(2, imported)
        assertEquals(2, engine.status().digestCount)
        assertEquals(listOf("one", "two"), engine.all().map { it.text })
    }

    @Test
    fun loadMakesDigestsCurrentAndRebuildsTheIndex() {
        val engine = DigestEngine()
        val digests =
            listOf(
                digest("1", "the quick brown fox"),
                digest("2", "lazy dog sleeps"),
            )

        engine.load(digests)

        assertEquals(2, engine.status().digestCount)
        assertEquals(listOf("the quick brown fox", "lazy dog sleeps"), engine.all().map { it.text })
        assertEquals("the quick brown fox", engine.search("fox")[0].digest.text)
    }

    @Test
    fun reloadingTheSameDigestsSkipsTheRebuildAndKeepsTheClusterCache() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "the quick brown fox"), digest("2", "lazy dog sleeps")))
        val first = engine.clusters()

        // A fresh list with the same ids, text and modified times: nothing changed,
        // so the memoized clusters must be kept, not recomputed.
        engine.load(listOf(digest("1", "the quick brown fox"), digest("2", "lazy dog sleeps")))
        val second = engine.clusters()

        assertSame(first, second)
    }

    @Test
    fun loadingAChangedCollectionRebuilds() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "the quick brown fox"), digest("2", "lazy dog sleeps")))
        val first = engine.clusters()

        engine.load(
            listOf(
                digest("1", "the quick brown fox"),
                digest("2", "lazy dog sleeps"),
                digest("3", "a third passage"),
            ),
        )
        val second = engine.clusters()

        assertNotSame(first, second)
        assertEquals(3, engine.status().digestCount)
    }

    @Test
    fun anEditThatBumpsTheModifiedTimeRebuilds() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "the quick brown fox")))
        val first = engine.clusters()

        val edited = digest("1", "the quick brown fox").copy(modifiedAt = 999L)
        engine.load(listOf(edited))

        assertNotSame(first, engine.clusters())
    }

    @Test
    fun reloadingWithChangedTextButTheSameTimestampStillRebuilds() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "alpha beta")))
        assertEquals("alpha beta", engine.all().first().text)

        // Same id and modified time (the helper ties the time to the id), new text.
        // A timestamp-only reload guard would skip this and keep the stale digests;
        // comparing the digests themselves rebuilds, so search and themes stay true.
        engine.load(listOf(digest("1", "gamma delta")))

        assertEquals("gamma delta", engine.all().first().text)
        assertEquals(1, engine.search("gamma").size)
        assertTrue(engine.search("alpha").isEmpty())
    }

    @Test
    fun reloadingTheSameDigestsInANewOrderRebuilds() {
        val engine = DigestEngine()
        val a = digest("1", "alpha")
        val b = digest("2", "beta")
        engine.load(listOf(a, b))
        val first = engine.clusters()

        // The clusterer visits digests in order, so a reorder can cluster
        // differently and must rebuild rather than reuse the earlier order's result.
        engine.load(listOf(b, a))

        assertNotSame(first, engine.clusters())
        assertEquals(listOf("2", "1"), engine.all().map { it.id })
    }

    // Two digests that share a modification time, as the live Knowledge provider
    // can return: its sort (last_modified_time DESC) has no tie-breaker, so the
    // order of rows last touched in the same instant is not guaranteed from one
    // query to the next. The reader who saw a full rebuild after 30 minutes with
    // nothing added would hit exactly this if a tied pair came back swapped. The
    // paired tests below pin the engine's response so a device trace can be read
    // against a known baseline.
    private fun tiedPair(): Pair<Digest, Digest> {
        val tied = 1_700_000_000_000L
        val a = digest("1", "alpha beta gamma").copy(createdAt = tied, modifiedAt = tied)
        val b = digest("2", "delta epsilon zeta").copy(createdAt = tied, modifiedAt = tied)
        return a to b
    }

    @Test
    fun aSecondLoadOfTheSameTiedTimestampRowsInOrderSkipsTheRebuild() {
        // The control: nothing changed, not even order, so the load must skip the
        // index and similarity rebuild, keep the memoized clusters, and leave the
        // snapshot key untouched.
        val (a, b) = tiedPair()
        val engine = DigestEngine()
        engine.load(listOf(a, b))
        val clusters = engine.clusters()
        val key = engine.clusterKey()

        val outcome = engine.load(listOf(a, b))

        assertFalse(outcome.rebuilt)
        assertFalse(outcome.orderChanged)
        assertEquals(2, outcome.digestCount)
        assertSame(clusters, engine.clusters())
        assertEquals(key, engine.clusterKey())
    }

    @Test
    fun swappingTiedTimestampRowsRebuildsAndChangesTheSnapshotKeyEvenIfTheClustersMatch() {
        // The experiment: the same two records, same modification time, come back
        // in the other order. The engine must rebuild (it compares ordered lists)
        // and the snapshot key must change (its fingerprint is order-sensitive, so
        // a stale snapshot is rejected rather than reused across orders the
        // clusterer treats as different). The clusters themselves may legitimately
        // be identical for so small a pair, so that is deliberately not asserted:
        // what a trace sees is the rebuild and the key change, and those are pinned.
        val (a, b) = tiedPair()
        val engine = DigestEngine()
        engine.load(listOf(a, b))
        val clusters = engine.clusters()
        val key = engine.clusterKey()

        val outcome = engine.load(listOf(b, a))

        assertTrue(outcome.rebuilt)
        assertTrue(outcome.orderChanged)
        assertEquals(2, outcome.digestCount)
        assertNotSame(clusters, engine.clusters())
        assertNotEquals(key, engine.clusterKey())
        assertEquals(listOf("2", "1"), engine.all().map { it.id })
    }

    @Test
    fun anInPlaceEditRebuildsButIsNotReportedAsAReorder() {
        // A guard that orderChanged names a reorder specifically: editing a
        // digest's text in place rebuilds but keeps the order, so a trace can tell
        // "the provider reshuffled tied rows" from "a digest actually changed".
        val (a, b) = tiedPair()
        val engine = DigestEngine()
        engine.load(listOf(a, b))

        val outcome = engine.load(listOf(a.copy(text = "alpha beta gamma delta"), b))

        assertTrue(outcome.rebuilt)
        assertFalse(outcome.orderChanged)
        assertEquals(2, outcome.digestCount)
    }

    @Test
    fun addingADigestRebuildsButIsNotReportedAsAReorder() {
        // The size changes, so it is a genuine collection change, not the
        // tied-timestamp reshuffle orderChanged is meant to name.
        val (a, b) = tiedPair()
        val engine = DigestEngine()
        engine.load(listOf(a, b))

        val outcome = engine.load(listOf(a, b, digest("3", "a third passage")))

        assertTrue(outcome.rebuilt)
        assertFalse(outcome.orderChanged)
        assertEquals(3, outcome.digestCount)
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

    // Two annotations on one passage: the same key-less base id, differing only in
    // the comment, so withUniqueIds must tell them apart by content, not position.
    private fun keyless(comment: String): Digest =
        Digest(
            id = "gen-shared",
            text = "Same passage",
            comment = comment,
            provenance = Provenance(SourceType.NOTE, "Note/shared.note", null, "shared"),
            createdAt = 1,
            modifiedAt = 1,
            hasHandwriting = false,
        )

    @Test
    fun loadCollapsesExactDuplicatesButKeepsDistinctRecords() {
        // load() is the seam both the .snbak importer and the live provider reach.
        // An exact duplicate (the same row twice) collapses to one; two distinct
        // digests that collide on an id are both kept with unique ids, so no record
        // is lost and the id-keyed structures downstream still see unique ids.
        val a = digest("1", "alpha")
        val b = digest("1", "beta")
        val c = digest("1", "gamma")
        // Same base id, distinguished only by its handwriting: must not collapse.
        val d = a.copy(text = "delta", hasHandwriting = true)
        val engine = DigestEngine().apply { load(listOf(a, a, b, c, d)) }
        val all = engine.all()
        assertEquals(4, all.size)
        assertEquals(setOf("alpha", "beta", "gamma", "delta"), all.map { it.text }.toSet())
        assertEquals(4, all.map { it.id }.toSet().size)
    }

    @Test
    fun aProviderReorderDoesNotMoveALinkOntoTheOtherCollidingAnnotation() {
        // Two annotations collide on a key-less id. A link saved for the first must
        // not jump to the second when the provider returns them in a different order.
        val first = keyless("First observation")
        val second = keyless("Second observation")
        val partner = digest("7", "an unrelated partner")
        val engine = DigestEngine().apply { load(listOf(first, second, partner)) }

        val firstId = engine.all().first { it.comment == "First observation" }.id
        engine.links.approve(firstId, "7")

        // The provider now returns the two annotations in the opposite order.
        engine.load(listOf(second, first, partner))

        val reloadedFirstId = engine.all().first { it.comment == "First observation" }.id
        val secondId = engine.all().first { it.comment == "Second observation" }.id
        // The first annotation's id is derived from its content, not its position, so
        // the reorder leaves it unchanged and its link follows it...
        assertEquals(firstId, reloadedFirstId)
        assertTrue(engine.links.approvedPartnersOf(reloadedFirstId).contains("7"))
        // ...and never transfers to the second annotation.
        assertFalse(engine.links.approvedPartnersOf(secondId).contains("7"))
    }

    @Test
    fun aClusterSnapshotRestoresTheThemesSoARelaunchSkipsClustering() {
        val digests =
            listOf(
                digest("1", "deep work focus"),
                digest("2", "deep work attention"),
                digest("3", "gardening tomatoes soil"),
            )
        val source = DigestEngine().apply { load(digests) }
        val snapshot = source.clusterSnapshot()

        // A new engine (as after the host relaunches the plugin) loads the same
        // digests and reinstalls the themes from the snapshot instead of rebuilding.
        val target = DigestEngine().apply { load(digests) }
        val restored = target.restoreClusters(snapshot)

        assertTrue(restored)
        assertFalse(target.clustersNeedPersist())
        assertEquals(
            source.themesBySize().map { theme -> theme.members.map { it.id } },
            target.themesBySize().map { theme -> theme.members.map { it.id } },
        )
    }

    @Test
    fun aSnapshotFromChangedContentIsRejectedSoThemesAreNeverStale() {
        val snapshot = DigestEngine().apply { load(listOf(digest("1", "deep work focus"))) }.clusterSnapshot()

        val other = DigestEngine().apply { load(listOf(digest("1", "gardening tomatoes soil"))) }

        assertFalse(other.restoreClusters(snapshot))
    }

    @Test
    fun freshClustersNeedPersistingUntilTheWriteIsConfirmed() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "deep work focus"), digest("2", "deep work attention")))

        // Nothing has been clustered yet, so there is nothing to save.
        assertFalse(engine.clustersNeedPersist())
        engine.clusters()
        assertTrue(engine.clustersNeedPersist())
        // Serializing alone does not clear the flag: it clears only when the caller
        // confirms the write succeeded, so a failed write is retried, not lost.
        engine.clusterSnapshot()
        assertTrue(engine.clustersNeedPersist())
        engine.markClustersPersisted()
        assertFalse(engine.clustersNeedPersist())
    }

    @Test
    fun movingContentBetweenIdsRejectsTheSnapshot() {
        // Two digests swap their text while keeping their ids. A fingerprint that
        // summed id and text hashes separately would produce the same key for both
        // collections; binding each field per digest keeps the keys distinct, so
        // the now-wrong snapshot is rejected and the themes rebuild.
        val snapshot = DigestEngine().apply { load(listOf(digest("1", "alpha"), digest("2", "beta"))) }.clusterSnapshot()

        val swapped = DigestEngine().apply { load(listOf(digest("1", "beta"), digest("2", "alpha"))) }

        assertFalse(swapped.restoreClusters(snapshot))
    }

    @Test
    fun reorderingTheSameDigestsRejectsTheSnapshot() {
        // The clusterer visits digests in order, so a different order can cluster
        // differently; the key is order-sensitive, so a reorder rebuilds.
        val one = digest("1", "alpha")
        val two = digest("2", "beta")
        val snapshot = DigestEngine().apply { load(listOf(one, two)) }.clusterSnapshot()

        val reordered = DigestEngine().apply { load(listOf(two, one)) }

        assertFalse(reordered.restoreClusters(snapshot))
    }

    @Test
    fun aSnapshotThatDoesNotCoverEveryDigestIsRejected() {
        val a = digest("1", "deep work focus")
        val b = digest("2", "deep work attention")
        val c = digest("3", "gardening tomatoes soil")
        val engine = DigestEngine().apply { load(listOf(a, b, c)) }

        // A snapshot with the matching key but missing digest 3: clustering is a
        // complete partition, so a membership that does not cover the corpus
        // exactly is rejected rather than shown with digests silently dropped.
        val partial = ClusterSnapshot.encode(engine.clusterKey(), listOf(Cluster("x", listOf("x"), "x", listOf(a, b))))

        assertFalse(engine.restoreClusters(partial))
    }

    @Test
    fun aSnapshotThatDoubleCountsADigestIsRejected() {
        val a = digest("1", "deep work focus")
        val b = digest("2", "deep work attention")
        val c = digest("3", "gardening tomatoes soil")
        val engine = DigestEngine().apply { load(listOf(a, b, c)) }

        // Three members, but one digest appears twice and another is missing: the
        // count matches the corpus yet the membership is not the complete partition
        // clustering guarantees, so it is rejected rather than shown double-counted.
        val doubled = ClusterSnapshot.encode(engine.clusterKey(), listOf(Cluster("x", listOf("x"), "x", listOf(a, a, b))))

        assertFalse(engine.restoreClusters(doubled))
    }

    @Test
    fun searchesTheDigestsItImported() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"the quick brown fox","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"lazy dog sleeps","sourcePath":"Note/b.note","creationTime":2}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val results = engine.search("fox")
        assertEquals(1, results.size)
        assertEquals("the quick brown fox", results[0].digest.text)
    }

    @Test
    fun findsTheNeighboursOfADigestItImported() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening in spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val neighbours = engine.related(engine.all().first())
        assertEquals(listOf("deep work focus"), neighbours.map { it.digest.text })
    }

    @Test
    fun groupsNearDuplicateDigestsItImported() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"Deep work is valuable","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work is valuable","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening in spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val groups = engine.duplicates()
        assertEquals(1, groups.size)
        assertEquals(2, groups.first().members.size)
    }

    @Test
    fun clustersTheDigestsItImportedIntoThemes() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus concentration","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus attention","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening tomatoes soil spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val clusters = engine.clusters()
        assertEquals(2, clusters.size)
    }

    @Test
    fun reusesTheClusteringAcrossCallsAndRebuildsWhenTheCollectionChanges() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus concentration","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus attention","sourcePath":"Note/b.note","creationTime":2}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        // The same digests and threshold reuse the memoized clustering.
        assertSame(engine.clusters(), engine.clusters())
        val before = engine.clusters()
        // Reloading the unchanged collection keeps the cache (no needless rebuild).
        engine.load(engine.all())
        assertSame(before, engine.clusters())
        // A load that changes the collection invalidates it, so a fresh clustering
        // is returned.
        engine.load(engine.all() + digest("3", "gardening tomatoes soil spring"))
        assertNotSame(before, engine.clusters())
    }

    @Test
    fun buildsAThemeGraphFromItsClusters() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus concentration","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus attention","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening tomatoes soil spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val graph = engine.themeGraph()
        assertEquals(2, graph.themes.size)
        assertTrue(graph.themes.all { it.size >= 1 })
    }

    @Test
    fun flashcardsBuildClozeCardsFromTheDigests() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "deep work builds concentration")))
        val cards = engine.flashcards()
        assertEquals("concentration", cards.first().answer)
        assertTrue(cards.first().prompt.contains("_____"))
    }

    @Test
    fun exportResearchGroupsThemesAndTheConfirmedConnections() {
        val engine = DigestEngine()
        engine.load(
            listOf(
                digest("1", "deep work focus concentration"),
                digest("2", "deep work focus attention"),
                digest("3", "an unrelated gardening note"),
            ),
        )
        engine.links.setType("1", "2", "Supports")

        val md = engine.exportResearch()

        assertTrue(md.startsWith("# SuperDigest research export"))
        assertTrue(md.contains("## Themes"))
        assertTrue(md.contains("## Connections"))
        // The confirmed pair appears once, typed, not duplicated in both directions.
        assertEquals(1, Regex("_\\(Supports\\)_").findAll(md).count())
    }

    @Test
    fun rediscoverResurfacesASpreadOfOlderDigests() {
        val engine = DigestEngine()
        assertEquals(emptyList<Digest>(), engine.rediscover())

        engine.load((1..6).map { digest(it.toString(), "idea $it") })
        assertEquals(emptyList<Digest>(), engine.rediscover(0))

        // Fewer than asked: all of them, oldest first.
        val few = DigestEngine()
        few.load(listOf(digest("3", "c"), digest("1", "a"), digest("2", "b")))
        assertEquals(listOf("1", "2", "3"), few.rediscover(5).map { it.id })

        // More than asked: an even spread, oldest first (indices 0, 2, 4).
        assertEquals(listOf("1", "3", "5"), engine.rediscover(3).map { it.id })
    }

    @Test
    fun relatedCarriesTheUsersConnectionType() {
        val engine = DigestEngine()
        engine.load(
            listOf(
                digest("1", "deep work focus concentration"),
                digest("2", "deep work focus attention"),
            ),
        )
        engine.links.setType("1", "2", "Supports")

        val neighbour = engine.related(engine.all().first()).first { it.digest.id == "2" }
        assertEquals("Supports", neighbour.connectionType)
    }

    @Test
    fun mergesAndUnmergesThemes() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus concentration","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus attention","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening tomatoes soil spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val before = engine.themeViews()
        assertEquals(2, before.size)

        // Merge the two themes into one; its members are the union of both.
        engine.themeChoices.merge(before[0].signature, before[1].signature)
        val merged = engine.themeViews()
        assertEquals(1, merged.size)
        val one = merged.first()
        assertTrue(one.merged)
        assertEquals(3, one.cluster.members.size)

        // Unmerging restores the two separate themes.
        engine.themeChoices.unmerge(one.signature)
        assertEquals(2, engine.themeViews().size)
    }

    @Test
    fun exportsAsMarkdownAndAsJson() {
        val engine = DigestEngine()
        engine.load(listOf(digest("1", "one note")))
        assertTrue(engine.export(asMarkdown = true).contains("one note"))
        assertTrue(engine.export(asMarkdown = false).contains("one note"))
    }

    @Test
    fun appliesTheUsersThemeNamesAndPins() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus concentration","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus attention","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening tomatoes soil spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val initial = engine.themeViews()
        assertEquals(2, initial.size)
        // Biggest first by default: the two-member focus theme leads the single-member one.
        val biggest = initial.first()
        assertEquals(2, biggest.cluster.members.size)
        val small = initial.last()

        // Renaming by signature changes only the displayed label.
        engine.themeChoices.rename(small.signature, "Garden")
        val renamed = engine.themeViews().first { it.signature == small.signature }
        assertEquals("Garden", renamed.cluster.label)

        // Pinning the smaller theme floats it ahead of the bigger one.
        engine.themeChoices.pin(small.signature, true)
        val top = engine.themeViews().first()
        assertEquals(small.signature, top.signature)
        assertTrue(top.pinned)
    }

    @Test
    fun laysTheThemesOutOnTheMap() {
        val engine = DigestEngine()
        engine.importBackup(
            snbak(
                "knowledge.json" to
                    """
                    [
                      {"content":"deep work focus concentration","sourcePath":"Note/a.note","creationTime":1},
                      {"content":"deep work focus attention","sourcePath":"Note/b.note","creationTime":2},
                      {"content":"gardening tomatoes soil spring","sourcePath":"Note/c.note","creationTime":3}
                    ]
                    """.trimIndent().toByteArray(Charsets.UTF_8),
            ),
        )
        val nodes = engine.map()
        assertEquals(2, nodes.size)
        assertTrue(nodes.all { it.x in 0.0..1.0 && it.y in 0.0..1.0 })
    }

    private fun linkBackup(): ByteArray =
        snbak(
            "knowledge.json" to
                """
                [
                  {"content":"deep work focus","knowledgeBaseUniqueAttribute":"a","sourcePath":"Note/a.note","creationTime":1},
                  {"content":"deep work attention","knowledgeBaseUniqueAttribute":"b","sourcePath":"Note/b.note","creationTime":2},
                  {"content":"gardening tomatoes soil","knowledgeBaseUniqueAttribute":"c","sourcePath":"Note/c.note","creationTime":3}
                ]
                """.trimIndent().toByteArray(Charsets.UTF_8),
        )

    private fun digestA(engine: DigestEngine): Digest = engine.all().first { it.id == "a" }

    @Test
    fun rejectingALinkRemovesItFromRelated() {
        val engine = DigestEngine()
        engine.importBackup(linkBackup())
        assertEquals(listOf("b"), engine.related(digestA(engine)).map { it.digest.id })

        engine.links.reject("a", "b")
        assertTrue(engine.related(digestA(engine)).isEmpty())
    }

    @Test
    fun approvingAnExistingNeighbourMarksItConfirmed() {
        val engine = DigestEngine()
        engine.importBackup(linkBackup())
        engine.links.approve("a", "b")

        val neighbours = engine.related(digestA(engine))
        assertEquals(listOf("b"), neighbours.map { it.digest.id })
        assertTrue(neighbours.first().approved)
    }

    @Test
    fun approvingANonOverlappingPairPinsItToTheTop() {
        val engine = DigestEngine()
        engine.importBackup(linkBackup())
        engine.links.approve("a", "c")
        engine.links.approve("a", "ghost") // an id no longer present is simply ignored

        val neighbours = engine.related(digestA(engine))
        assertEquals("c", neighbours.first().digest.id)
        assertTrue(neighbours.first().approved)
        assertTrue(neighbours.any { it.digest.id == "b" && !it.approved })
        assertTrue(neighbours.none { it.digest.id == "ghost" })
    }

    @Test
    fun linkDecisionsSurviveExportAndImport() {
        val first = DigestEngine()
        first.importBackup(linkBackup())
        first.links.reject("a", "b")
        val saved = first.links.toJson()

        val second = DigestEngine()
        second.importBackup(linkBackup())
        second.links.load(saved)
        assertTrue(second.related(digestA(second)).isEmpty())
    }

    @Test
    fun relatedForADigestNoLongerPresentIsEmptyEvenWithApprovedLinks() {
        val engine = DigestEngine()
        engine.importBackup(linkBackup())
        engine.links.approve("gone", "b")

        val stranger = digestA(engine).copy(id = "gone")
        assertTrue(engine.related(stranger).isEmpty())
    }

    @Test
    fun importingAnEmptyBackupLeavesTheEngineEmpty() {
        val engine = DigestEngine()
        engine.importBackup(snbak("knowledge.json" to "[]".toByteArray(Charsets.UTF_8)))
        assertEquals(0, engine.status().digestCount)
        assertTrue(engine.all().isEmpty())
    }

    private fun snbak(vararg entries: Pair<String, ByteArray>): ByteArray {
        val out = ByteArrayOutputStream()
        ZipOutputStream(out).use { zip ->
            for ((name, bytes) in entries) {
                zip.putNextEntry(ZipEntry(name))
                if (bytes.isNotEmpty()) zip.write(bytes)
                zip.closeEntry()
            }
        }
        return out.toByteArray()
    }
}
