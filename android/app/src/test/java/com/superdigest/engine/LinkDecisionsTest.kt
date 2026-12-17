package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkDecisionsTest {
    @Test
    fun approvalsAreUndirectedAndQueryableFromEitherEnd() {
        val decisions = LinkDecisions()
        decisions.approve("a", "b")

        assertEquals(setOf("b"), decisions.approvedPartnersOf("a"))
        assertEquals(setOf("a"), decisions.approvedPartnersOf("b"))
    }

    @Test
    fun theLastDecisionWins() {
        val decisions = LinkDecisions()
        decisions.approve("a", "b")
        decisions.reject("a", "b")

        assertTrue(decisions.approvedPartnersOf("a").isEmpty())
        assertEquals(setOf("b"), decisions.rejectedPartnersOf("a"))

        decisions.approve("a", "b")
        assertEquals(setOf("b"), decisions.approvedPartnersOf("a"))
        assertTrue(decisions.rejectedPartnersOf("a").isEmpty())
    }

    @Test
    fun theKeyIsOrderIndependent() {
        val decisions = LinkDecisions()
        decisions.approve("z", "a")
        decisions.approve("c", "a")

        assertEquals(setOf("z", "c"), decisions.approvedPartnersOf("a"))
    }

    @Test
    fun partnersOfAnUnrelatedIdAreEmpty() {
        val decisions = LinkDecisions()
        decisions.approve("x", "y")
        assertTrue(decisions.approvedPartnersOf("z").isEmpty())
    }

    @Test
    fun serializesAndLoadsBack() {
        val original = LinkDecisions()
        original.approve("a", "b")
        original.reject("c", "d")

        val restored = LinkDecisions()
        restored.load(original.toJson())

        assertEquals(setOf("b"), restored.approvedPartnersOf("a"))
        assertEquals(setOf("d"), restored.rejectedPartnersOf("c"))
    }

    @Test
    fun loadingAnEmptyObjectClearsDecisions() {
        val decisions = LinkDecisions()
        decisions.approve("a", "b")
        decisions.load("{}")
        assertTrue(decisions.approvedPartnersOf("a").isEmpty())
    }
}
