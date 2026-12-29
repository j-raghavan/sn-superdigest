# 0005: Custom themes as an overlay on automatic clustering

Status: accepted

## Context

Themes are produced by clustering ([0004](0004-pure-kotlin-index.md) and the
`DigestClusterer`): the engine groups digests by similarity and labels each group
by its keywords. The user can already rename, pin and merge those automatic
themes; each choice is keyed by a keyword-derived signature so it re-applies after
reclustering (`ThemeDecisions`).

v1.1 adds themes the user creates themselves: a named theme they fill with the
digests they choose, kept alongside the automatic ones. That raises two questions
the existing signature model does not answer. A user theme has no keywords of its
own to derive a signature from, so it needs its own stable identity. And its
membership is a set of specific digests, which has to survive both reclustering
and the digest reload that precedes it, including the key-less identity hazards
[0001](0001-backup-first-digest-access.md) and the collision work in #38 dealt with.

## Decision

A custom theme is a first-class, user-created theme with:

- a stable generated id (a UUID), distinct from the `gen-` key-less digest ids and
  from keyword signatures, used wherever an automatic theme uses its signature;
- a user-given name, shown as the theme's label;
- an ordered membership of digest ids.

Membership keys on the digest id. Because #38 made that id stable and
collision-free (edit-stable when unique, content-derived and never reused bare
once ambiguous), a membership entry that matches no current digest, the digest was
deleted, or became ambiguous and was re-suffixed, simply resolves to nothing and
the digest keeps its automatic home. That is the same "unresolved rather than
misattributed" rule the link decisions follow, and it needs no new machinery here:
the id layer already guarantees a membership can never land on the wrong
annotation.

Custom themes are an overlay applied in one place, `DigestEngine.themeViews`, over
the clustered result: a digest claimed by a custom theme is removed from its
automatic cluster (emptied automatic clusters drop), and each custom theme is
appended as its own theme. Everything that reads `themeViews` or `themesBySize`
therefore agrees on the overlay: the tab strip, the knowledge graph, the map's
tree, graph and timeline views (which all read the themes list), and the research
export. The lower-level `map()` layout helper, which lays out the raw clusters and
is not on the current UI path, is left unchanged.

The memberships persist as `custom-themes.json` in the plugin's private storage,
loaded on start and rewritten on each change, the same pattern as the link and
theme decisions and the ambiguous-id set. Custom themes are pure Kotlin
(`CustomThemes`), unit-tested on the JVM like the rest of the engine; the bridge
and UI that expose them stay off the JVM gate as usual.

## Consequences

- A digest lives in at most one custom theme; adding it to one removes it from any
  other, so membership stays unambiguous.
- A custom theme the user emptied (or whose members no longer resolve) stays in the
  list as an empty theme they own, rather than vanishing, until they delete it.
- A custom theme carries no keywords of its own in this version, so it does not
  draw keyword-based cross-links in the graph; its name is its label and its
  members still carry it. Deriving keywords for a custom theme is a later refinement.
