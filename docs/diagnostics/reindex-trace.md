# Diagnosing an unexpected re-index

A reader reported that SuperDigest re-indexed their whole collection after about
30 minutes without their adding anything. v1.0.2 already skips the rebuild when
the collection is unchanged (`DigestEngine.load` compares the ordered digest
list) and caches the themes between runs (`cluster-snapshot.json`, keyed by a
content fingerprint). So a rebuild with nothing added means one of those guards
did not hold. This note is how I find out which, before I change anything.

The leading hypothesis is a tie in the provider's sort. `KnowledgeProvider`
reads the live collection ordered `last_modified_time DESC` with no secondary
key, so two rows last touched in the same instant can come back in a different
order from one query to the next. `load` compares ordered lists, and the
snapshot fingerprint is order-sensitive, so a swapped tied pair looks like a
changed collection and rebuilds. That is a hypothesis. A JVM test can prove the
engine rebuilds on a reorder; only a device trace can show that this is what the
reader actually hit.

## What the JVM test already pins

`DigestEngineTest` models the tie directly (`tiedPair`, two digests sharing a
modification time) and asserts the engine's response as a baseline to read a
device trace against:

- `aSecondLoadOfTheSameTiedTimestampRowsInOrderSkipsTheRebuild`: the same records
  in the same order skip the rebuild (`rebuilt = false`, clusters kept, key
  unchanged). This is the control.
- `swappingTiedTimestampRowsRebuildsAndChangesTheSnapshotKeyEvenIfTheClustersMatch`:
  the same records swapped rebuild (`rebuilt = true`, `orderChanged = true`) and
  the snapshot key changes, so the saved themes are rejected. The clusters can
  legitimately be identical for a tiny pair, so that is not asserted.
- `anInPlaceEditRebuildsButIsNotReportedAsAReorder`: a text edit rebuilds but is
  not a reorder, so `orderChanged` names a reshuffle specifically, not any change.

## The trace format

`SuperDigestEngineModule.refresh` logs one line per live refresh, through
`android.util.Log.i`, counts and outcomes only and never any digest text:

```
refresh engine=<hex> count=<n> rebuilt=<bool> orderChanged=<bool> snapshotHit=<bool>
```

- `engine`: the identity hash of the engine instance. A new value means a fresh
  engine, so the host recreated the module (a cold reopen). The same value across
  two traces means the same still-running engine.
- `count`: how many live digests the provider returned.
- `rebuilt`: false when `load` skipped the work because the ordered collection was
  identical; true when it rebuilt the index and similarity model.
- `orderChanged`: true when the same digest ids came back in a different order,
  false for an add or a removal. This is strictly an id-order change, not a proof
  of the tied-timestamp sort: an edited digest moving up the newest-first list
  also triggers it. So it is a lead, not a verdict (see the fix section).
- `snapshotHit`: true when the saved themes matched the current corpus and were
  reused, so clustering was skipped even if the index was rebuilt.

Capture it with:

```
adb logcat -c            # clear, so the trace is only this run
adb logcat | grep SUPERDIGEST
```

The native tag is `SUPERDIGEST` and the JS tag (`src/diagnostics/log.ts`) is
`[SUPERDIGEST]`, so the one grep catches both.

In Phase 0 every refresh is the automatic one on mount, so there is no trigger
field yet. The manual Refresh button in Phase 1 will add its own trigger so a
user-initiated refresh is distinguishable from the mount one.

## The three device cases

Run all three against the same unchanged library and record the trace line for
each.

1. **A second refresh in a running session.** Open SuperDigest, let it settle,
   then trigger another refresh (reopen the view, or tap Refresh once it exists).
   Expected if the guards hold: same `engine`, `rebuilt=false`. A `rebuilt=true`
   here with `orderChanged=true` is the tied-row reshuffle in a live engine, which
   is the reader's bug.
2. **A cold reopen.** Fully close the plugin and open it again. Expected: a new
   `engine`, `rebuilt=true` (a fresh engine has nothing to compare against), and
   ideally `snapshotHit=true` so the themes are reused and clustering is skipped.
   A rebuilt index here is normal; a snapshot miss is the thing to note.
3. **A return after about 30 minutes.** Leave the device idle, then come back,
   matching the reader's report. Record whether the engine is the same (the
   session survived) or new (the host reclaimed it), and the three booleans.

Reading them together: a new `engine` tells a cold reopen from an unexpected
rebuild in a still-running one. `orderChanged=true` with an unchanged `count` is a
lead toward the tied-timestamp sort, not a verdict: an edited digest re-sorting to
the top of the newest-first list shows the same id-order change. `snapshotHit=false`
after a reorder is the order-sensitive fingerprint rejecting the saved themes.

## The fix, only after the trace confirms the cause

`orderChanged=true` is necessary but not sufficient. Before touching the sort,
confirm the records were otherwise unchanged and moved only within an
equal-`last_modified_time` group (no edit, add or removal that would legitimately
re-sort a row). Rule out an edit by checking the moved digests' text and
modification times are identical across the two reads; if a digest changed, the
reorder is a correct re-sort and the sort is not at fault.

If, and only if, that holds, the fix is a deterministic secondary sort key in
`KnowledgeProvider` that preserves newest-first browsing (for example
`last_modified_time DESC, knowledge_base_unique_attribute ASC`), so tied rows
always come back in the same order and both `load` and the fingerprint see a
stable collection. I replay case 1 after the change to confirm it stops
rebuilding. I do not change the sort before the trace earns it.
