package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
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

    @Test
    fun loadReportsSuccessForTheJsonItWrites() {
        val original = LinkDecisions()
        original.approve("a", "b")
        assertTrue(LinkDecisions().load(original.toJson()))
    }

    @Test
    fun aCorruptFileLeavesNoDecisionsRatherThanThrowing() {
        val decisions = LinkDecisions()
        decisions.approve("a", "b")
        // A write cut short by a power loss leaves a truncated, unparseable file.
        assertFalse(decisions.load("{\"approved\":[\"a"))
        assertTrue(decisions.approvedPartnersOf("a").isEmpty())
        assertTrue(decisions.rejectedPartnersOf("a").isEmpty())
    }

    @Test
    fun aWrongShapeLeavesNoDecisions() {
        val decisions = LinkDecisions()
        decisions.approve("a", "b")
        // Parseable JSON, wrong shape: approved is a string, not an array.
        assertFalse(decisions.load("{\"approved\":\"nope\"}"))
        assertTrue(decisions.approvedPartnersOf("a").isEmpty())
    }

    @Test
    fun settingATypeConfirmsTheLinkAndStoresItOrderIndependently() {
        val decisions = LinkDecisions()
        decisions.setType("b", "a", "Supports")
        assertEquals(setOf("b"), decisions.approvedPartnersOf("a"))
        assertEquals("Supports", decisions.typeOf("a", "b"))
        assertEquals("Supports", decisions.typeOf("b", "a"))
    }

    @Test
    fun aBlankTypeClearsIt() {
        val decisions = LinkDecisions()
        decisions.setType("a", "b", "Supports")
        decisions.setType("a", "b", "   ")
        assertNull(decisions.typeOf("a", "b"))
        // The link stays confirmed; only the type is cleared.
        assertEquals(setOf("b"), decisions.approvedPartnersOf("a"))
    }

    @Test
    fun dismissingForgetsTheType() {
        val decisions = LinkDecisions()
        decisions.setType("a", "b", "Extends")
        decisions.reject("a", "b")
        assertNull(decisions.typeOf("a", "b"))
    }

    @Test
    fun theTypePersistsThroughJson() {
        val original = LinkDecisions()
        original.setType("a", "b", "Contrasts with")

        val restored = LinkDecisions()
        restored.load(original.toJson())

        assertEquals(setOf("b"), restored.approvedPartnersOf("a"))
        assertEquals("Contrasts with", restored.typeOf("a", "b"))
    }
}
