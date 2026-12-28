package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * How [DigestEngine.load] gives every digest a unique id, and how a key-less id
 * stays stable and collision-free across reorders, edits and deletions. The seam
 * both the backup importer and the live provider pass through, so these guard the
 * identity rules in one place.
 */
class DigestIdentityTest {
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
    fun aSurvivingAnnotationDoesNotInheritADeletedTwinsLink() {
        // Three loads: one annotation alone, then both, then only the other. The
        // survivor must not reclaim the bare id the first held, and so must not
        // inherit the link saved under it.
        val first = keyless("First observation")
        val second = keyless("Second observation")
        val partner = digest("7", "an unrelated partner")
        val engine = DigestEngine()

        // 1) Only the first is present: it takes the bare base id, and a link.
        engine.load(listOf(first, partner))
        val bareId = engine.all().first { it.comment == "First observation" }.id
        engine.links.approve(bareId, "7")

        // 2) Both present: the base id is now ambiguous, both are suffixed.
        engine.load(listOf(first, second, partner))

        // 3) The first is deleted; only the second survives.
        engine.load(listOf(second, partner))
        val survivorId = engine.all().first { it.comment == "Second observation" }.id

        assertNotEquals(bareId, survivorId)
        assertFalse(engine.links.approvedPartnersOf(survivorId).contains("7"))
    }

    @Test
    fun theAmbiguityMemorySurvivesARestartSoTheSurvivorStaysSuffixed() {
        val first = keyless("First observation")
        val second = keyless("Second observation")

        // A first engine sees the collision, so it records the base id as ambiguous
        // and flags it for persisting.
        val engine = DigestEngine()
        engine.load(listOf(first))
        engine.load(listOf(first, second))
        assertTrue(engine.ambiguousBaseIdsNeedPersist())
        val saved = engine.ambiguousBaseIds.toJson()

        // A fresh engine (as after a restart) loads only the saved ambiguity, then
        // sees just the survivor. It must still suffix it, not resurrect the bare id.
        val restarted = DigestEngine()
        assertTrue(restarted.ambiguousBaseIds.load(saved))
        restarted.load(listOf(second))
        val survivorId = restarted.all().single().id
        assertNotEquals("gen-shared", survivorId)
        assertTrue(survivorId.startsWith("gen-shared#"))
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
}
