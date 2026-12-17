# 0002 — Local-first intelligence

Status: accepted

## Context

The value of SuperDigest is in relating digests: similarity, near-duplicates,
theme clusters, and a knowledge graph. That work could be done with cloud
embeddings or an LLM, or with classic information retrieval running on the
device. The device is e-ink and resource-constrained, and a hard product goal is
no account and no API key.

## Decision

All core intelligence runs locally with classic text analysis: full-text search,
TF-IDF / BM25 cosine similarity, n-gram or hash near-duplicate detection, and
graph-community clustering with keyword theme labels. No network, no key.

Optional semantic enrichment (on-device embeddings for similarity across
different vocabulary, or an LLM for cluster labels) is deferred to v0.3 and sits
behind a flag that is off by default. It is added only after the lexical
relationships are shown to be useful, and it never becomes a requirement.

## Consequences

- The plugin is usable the moment a backup is imported, with nothing to set up.
- Relationship quality is validated before any model is added: the acceptance
  test is Precision@5 on a labeled corpus (target around 70%).
- Rendering stays e-ink friendly: layouts are precomputed and static, not
  animated force-directed simulations.
- The analysis runs in native Kotlin, off the JS thread, for speed (see
  [0003](0003-kotlin-engine-for-speed.md)).
