# 0005: Custom themes as an additive overlay, manual or saved-search

Status: accepted

## Context

Themes are produced by clustering ([0004](0004-pure-kotlin-index.md) and the
`DigestClusterer`): the engine groups digests by similarity and labels each group
by its keywords. The user can rename, pin and merge those automatic themes, each
choice keyed by a keyword-derived signature so it re-applies after reclustering
(`ThemeDecisions`).

v1.1 adds themes the user owns. Two kinds:

- a **manual** theme, filled by hand with the digests the user chooses;
- a **saved-search** theme, defined by a query, whose members are whatever matches
  it, minus the false positives the user has excluded.

The questions the automatic model does not answer: a user theme has no keywords to
derive a signature from, so it needs its own stable identity; its membership has to
survive reclustering and the digest reload that precedes it, including the key-less
identity hazards [0001](0001-backup-first-digest-access.md) and the collision work
in #38 dealt with; and the two kinds have to coexist with the automatic themes
without disturbing them.

## Decision

A custom theme is a first-class, user-created theme with a stable generated id (a
UUID), distinct from the `gen-` key-less digest ids and from keyword signatures,
used wherever an automatic theme uses its signature. It is one of two kinds:

- **manual**: an ordered set of digest ids. A digest may be in any number of manual
  themes (membership is a tag, not a move), so adding it to one does not remove it
  from another.
- **saved-search**: a query string and a set of excluded digest ids. Its members are
  computed live, the current matches of the query with the excluded ids removed, so
  digests added later that match appear automatically and a false positive the user
  drops stays dropped.

The overlay is **additive**. Custom themes are applied in one place,
`DigestEngine.themeViews`, over the clustered result: the automatic themes are left
exactly as clustered, and each custom theme is appended as its own theme. A digest
therefore keeps its place in its automatic cluster and also appears in every custom
theme it belongs to; custom themes are lenses over the collection, not a
repartition of it. Everything that reads `themeViews` or `themesBySize` agrees on
the overlay: the tab strip, the knowledge graph, the map's tree, graph and timeline
views (which read the themes list), and the research export. The lower-level `map()`
layout helper, which lays out the raw clusters and is not on the current UI path, is
left unchanged.

Membership resolves by the stable digest id. Because #38 made that id edit-stable
when unique and content-derived and never reused bare once ambiguous, a manual
member id that matches no current digest (deleted, or ambiguous and re-suffixed) is
left out rather than landing on the wrong annotation, the same "unresolved rather
than misattributed" rule the link decisions follow. A saved-search theme matches
against the live index, so it never names a digest that is gone, and its exclusions
are kept by id for the same reason.

The themes persist as `custom-themes.json` in the plugin's private storage, the same
pattern as the link and theme decisions and the ambiguous-id set, written through an
atomic temp-file-and-rename (`AtomicWrite`) so an interrupted save never truncates
the live file and wipes the collection; the bridge surfaces a failed write to the
caller rather than losing the edit silently. The store is pure Kotlin
(`CustomThemes`), unit-tested on the JVM like the rest of the engine; the bridge and
UI that expose them stay off the JVM gate as usual.

## Consequences

- A digest can sit in several custom themes at once and still in its automatic
  cluster: nothing is moved, so no automatic theme empties as a side effect.
- A manual theme the user emptied, or whose members no longer resolve, stays as an
  empty theme they own until they delete it. A saved-search theme with no current
  matches shows empty and refills when matching digests return.
- A saved-search theme cannot be hand-edited digest by digest: a match is dropped by
  excluding it, and the query defines what else belongs. Only manual themes take a
  hand-picked "add to theme".
- A custom theme carries no keywords of its own, so it draws no keyword-based
  cross-links in the graph; its name is its label and its members still carry it.
  Deriving keywords for a custom theme is a later refinement.
