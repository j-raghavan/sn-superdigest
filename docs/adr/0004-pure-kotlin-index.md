# 0004: Pure-Kotlin in-memory index (supersedes SQLite/FTS5 for v0.1)

Status: accepted (supersedes the index decision in [0003](0003-kotlin-engine-for-speed.md))

## Context

ADR 0002 and 0003 named the digest index as "SQLite / FTS5". Implementing it
surfaced two problems:

- FTS5 is a compile-time option in SQLite and is not guaranteed to be present in
  the Supernote's Android SQLite build, so a query could fail on device.
- Android's SQLite needs instrumentation or Robolectric to exercise, which
  conflicts with 0003's rule that the engine stays free of Android types and is
  verified by fast JVM unit tests. Search ranking, which M2 extends to BM25
  similarity (#11), would then live in SQL outside those tests.

The collection v0.1 targets is hundreds to a few thousand digests, small enough
that an in-memory index is fast.

## Decision

The index is a pure-Kotlin in-memory inverted index built from the imported
digests, with tf-idf ranking that M2 refines to BM25. No SQLite, no FTS5. It
lives in `com.superdigest.engine`, is built once per import, and is unit-tested
on the JVM like the rest of the engine.

Persistence (so a backup is not re-imported on every launch) is a separate
concern, added later behind a small storage port with a device-side adapter,
the same shape as the RN bridge and excluded from the JVM gate. Until then the
engine rebuilds the index from the backup on load.

## Consequences

- No dependency on an SQLite compile option that may be absent on the device.
- Search and ranking are plain Kotlin, so they are covered by the engine's fast
  JVM tests and shared directly with M2's similarity work.
- Memory holds the index; fine at v0.1 scale, revisited if a collection grows
  past what fits comfortably.
- Persistence is deferred, so v0.1 re-imports on load until the storage adapter
  lands.
