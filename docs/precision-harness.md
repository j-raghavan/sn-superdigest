# Precision@5 acceptance harness

Related Digests is only worth shipping if its suggestions are usually right. The
acceptance bar (see docs/adr/0002) is **mean Precision@5 of about 0.70**: for a
digest, of the top five related digests it suggests, roughly three and a half
should be ones a reader agrees belong together.

## What Precision@5 means here

For each digest the engine returns its top five neighbours (`related(digest, 5)`).
Precision@5 for that digest is `(neighbours in the top five that are truly
related) / 5`. The harness averages this over the whole corpus. "Truly related"
is the ground truth: on real data it is a hand label; in the automated harness
it is the digest's topic.

## The automated harness

`PrecisionAtFiveHarnessTest` runs the measurement against a reproducible
synthetic corpus so it can live in the gate and never flake:

- 200 digests across 20 topics (the "sources"), 10 digests each.
- Each digest is a bag of its topic's words, plus two words from a pool shared by
  every topic, plus (about a third of the time) one word borrowed from a
  neighbouring topic. The shared and borrowed words are deliberate noise, so the
  score sits well below a trivial 1.0 and a regression in the ranking shows up.
- The corpus is seeded (`SEED = 42`), so the number is the same on every run.
- Ground truth is topic membership; each digest's document name is unique, so the
  only signal the ranker has is the words.

The test asserts mean Precision@5 is at least 0.70. Its failure message reports
the measured value.

## Running it

On the Mac or on evo, from `android/`:

```
./gradlew :app:testDebugUnitTest --tests '*PrecisionAtFiveHarnessTest*'
```

It is part of the normal Kotlin test gate, so it also runs on every full gate.

## Validating on real data

The synthetic corpus proves the harness and the ranker clear the bar on
separable topics; it does not prove the bar on a real library. To validate real
data, build a corpus of exported digests, hand-label a sample of each digest's
top five as related or not, and run the same `meanPrecisionAtFive` measurement
with the hand labels as the ground truth. That is the real acceptance number.
