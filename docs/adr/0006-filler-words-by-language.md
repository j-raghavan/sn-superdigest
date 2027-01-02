# 0006: Filler words by language, for discovery only

Status: accepted

## Context

Themes were grouped and named from every word except English stop words. In a
collection in another language the most frequent words are its own filler, so
themes came out named "De La" or "Que", and passages were joined by words that
say nothing about their subject.

## Decision

- Keep a filler list for French, Spanish, German, Italian, Portuguese and Dutch,
  next to the English one.
- Read the language of each passage from its own filler, and drop only that
  language's. One combined list would lose real words: "pour" is filler in
  French and a verb in English. It takes two signs of a language to act on one, or
  a single sign in a collection already known to hold it. Otherwise the passage is
  read as English, as before.
- Use the lists for themes, related digests and near-duplicates. Search keeps the
  English list only, so its results do not change.
- When little of a collection is filler from any list, its language probably has
  none. There, a word that most of the rest of the collection also uses does not
  name a theme, unless the theme has nothing else.

## Consequences

- Theme keywords change for these languages, and keywords are what a rename, pin
  or merge is saved under. On the first clustering after an update, those choices
  follow a theme to its new keywords when more than half of the digests the two
  hold are shared, even when another theme now has the old keywords. A theme that
  split up can lose them.
- Better names do not mean fewer themes. Links that rested on filler are gone, so
  a theme held together only by them can split.
- A word that is filler far more often than not is treated as filler, so French
  "été" (been, or summer) does not name a theme. Search still finds it.
- A language with no list can still have passages joined by its filler. Adding a
  list to `FillerWords` fixes that; raise `ALGORITHM_VERSION` with it.
