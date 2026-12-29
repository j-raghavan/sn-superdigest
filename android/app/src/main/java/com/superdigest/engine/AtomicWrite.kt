package com.superdigest.engine

import java.io.File
import java.io.IOException

/**
 * Writes text to a file so a reader never sees a half-written file and an
 * interrupted write never truncates the live one: the content goes to a temporary
 * sibling that is then atomically renamed over the target. Returns whether the
 * content reached the target. On any failure the target keeps whatever it held
 * before, so the last good save stays readable rather than being clobbered by a
 * partial write.
 *
 * Pure (only java.io), so the engine's JVM gate exercises both the success and the
 * failure path, unlike IO buried in the Android bridge.
 */
object AtomicWrite {
    fun write(
        target: File,
        content: String,
    ): Boolean = writeVia(target, File(target.parentFile, "${target.name}.tmp"), content)

    /**
     * The same write with the temporary file named explicitly. This is the seam the
     * tests use: pointing [temp] at a path that cannot be written or renamed drives
     * the failure path deterministically, so the "a failed write leaves the previous
     * content readable" guarantee is verified rather than assumed.
     */
    internal fun writeVia(
        target: File,
        temp: File,
        content: String,
    ): Boolean =
        try {
            temp.writeText(content)
            if (temp.renameTo(target)) {
                true
            } else {
                temp.delete()
                false
            }
        } catch (ignored: IOException) {
            temp.delete()
            false
        }
}
