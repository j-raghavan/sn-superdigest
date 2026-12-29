package com.superdigest.engine

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

/**
 * The atomic write behind the custom-theme save: content reaches the target whole
 * or not at all, and a write that cannot complete leaves the previous good file
 * untouched rather than truncating it.
 */
class AtomicWriteTest {
    private val dir: File = Files.createTempDirectory("atomic-write").toFile()

    @After
    fun cleanUp() {
        dir.deleteRecursively()
    }

    @Test
    fun writesTheContentReportsSuccessAndLeavesNoTempBehind() {
        val target = File(dir, "custom-themes.json")
        assertTrue(AtomicWrite.write(target, "first"))
        assertEquals("first", target.readText())
        assertFalse(File(dir, "custom-themes.json.tmp").exists())
    }

    @Test
    fun aFailedWriteLeavesThePreviousContentReadable() {
        val target = File(dir, "custom-themes.json")
        assertTrue(AtomicWrite.write(target, "first"))

        // The temp file's directory does not exist, so the write throws and must not
        // touch the target: the first save stays readable.
        val unwritableTemp = File(dir, "missing/custom-themes.json.tmp")
        assertFalse(AtomicWrite.writeVia(target, unwritableTemp, "second"))
        assertEquals("first", target.readText())
    }

    @Test
    fun aRenameThatCannotReplaceTheTargetFailsAndCleansUpTheTemp() {
        // A directory cannot be replaced by renaming a file over it, so the rename
        // returns false; the write reports failure and removes its temp file.
        val target = File(dir, "occupied")
        target.mkdirs()
        File(target, "child").writeText("x")
        val temp = File(dir, "occupied.tmp")

        assertFalse(AtomicWrite.writeVia(target, temp, "content"))
        assertFalse(temp.exists())
    }
}
