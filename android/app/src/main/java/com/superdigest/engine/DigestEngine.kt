package com.superdigest.engine

/**
 * The on-device engine that holds the imported digests and answers queries over
 * them. v0.1 starts empty; import, search, related-digests and clustering land
 * on top of this in later milestones. Kept free of Android and React Native
 * types so it runs fast, is unit-tested as plain Kotlin, and is reused from the
 * RN bridge.
 */
class DigestEngine {
    /** A point-in-time summary of what the engine holds, for the UI's status line. */
    data class Status(
        val version: Int,
        val digestCount: Int,
    )

    fun status(): Status = Status(version = SCHEMA_VERSION, digestCount = 0)

    companion object {
        /** Bumped when the on-device index layout changes. */
        const val SCHEMA_VERSION = 1
    }
}
