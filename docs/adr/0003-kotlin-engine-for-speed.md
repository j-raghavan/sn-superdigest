# 0003: Kotlin engine for speed

Status: accepted (the index is amended by [0004](0004-pure-kotlin-index.md): a pure-Kotlin in-memory index, not SQLite/FTS5)

## Context

SuperDigest's work is CPU-bound: parsing a backup, building the index,
tokenizing, TF-IDF / BM25 similarity, near-duplicate detection, clustering and
graph layout, over collections that can run to thousands of digests, on an e-ink
device. Running that on the React Native JS thread would be slow and would jank
the UI.

## Decision

The engine is native Kotlin. All heavy logic (import and parse, the digest
index, similarity, clustering, graph layout) lives in `com.superdigest.engine`
as plain Kotlin, free of Android and React Native types so it stays fast and
unit-testable, and is held to a 97% line and branch coverage gate (Kover) with
JUnit. A thin bridge, `com.superdigest.bridge`, marshals calls to and from JS
and is excluded from the gate as device-only glue. The React Native layer is UI
and presentation only, with a typed native shim in `src/native/`.

## Consequences

- The compute runs off the JS thread, at native speed.
- The engine is verified by fast JVM unit tests, not only on the device.
- Two coverage gates run in CI: 97% on the JS (Jest) and 97% on the Kotlin
  engine (Kover), the latter alongside ktlint and detekt.
- JS stays thin: screens plus the native shim, which is excluded from JS
  coverage as device-only.
