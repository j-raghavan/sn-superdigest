package com.superdigest.engine

import org.junit.Assert.assertEquals
import org.junit.Test

class DigestEngineTest {
    @Test
    fun reportsSchemaVersionAndAnEmptyIndex() {
        val status = DigestEngine().status()
        assertEquals(DigestEngine.SCHEMA_VERSION, status.version)
        assertEquals(0, status.digestCount)
    }
}
