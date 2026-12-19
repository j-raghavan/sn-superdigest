# SuperDigest

<img src="assets/logo.svg" alt="SuperDigest" width="88" align="right">

A plugin for Supernote that helps you make sense of your Digests together.

Supernote's Digest is great at capturing passages: bracket some text in a PDF or
EPUB, recognize a bit of handwriting, type a note, and it lands in the Digest
app. But once I had a few hundred of them, the flat list stopped helping. I
could not see which ideas connected, which themes kept coming back, or where a
half-remembered snippet had come from. SuperDigest sits one level above Digest
and turns that pile into something I can actually work with.

It reads the digests I have already captured. Built out across the milestones
below, it lets me:

- **Browse and search** every digest across categories and sources.
- **Find related digests**: for any snippet, the ones most like it, with a note
  on why they are related and a jump back to where each came from.
- **See recurring themes**: digests that circle the same idea, grouped together.
- **Explore the map**: a cluster-first knowledge graph of how my digests connect.
- **Export** to Markdown and JSON, so my digests stay mine.

It runs entirely on the device. No account, no cloud, no API key.

## A quick tour

Here is the browse screen with every control labelled. The same overview opens
inside the plugin the first time I use it, and from More → Help any time after.

![What each control does](docs/images/overview.png)

## How it works

SuperDigest reads a Digest backup you export from the Digest app, normalizes
each entry while keeping its source (file, page, author, annotation), and builds
a small on-device index. Relationships come from classic text analysis running
locally, so there is nothing to sign in to and nothing to send anywhere.

The heavy work runs in a native Kotlin engine, off the UI thread, so it stays
fast on a large collection. React Native handles only the screens. See
[`docs/adr`](docs/adr) for the decisions behind this.

## Status

Early. The repository is being built in milestones:

- **v0.1 Digest Explorer**: import, browse, search, export.
- **v0.2 Connected Digests**: related digests, near-duplicates, theme clusters.
- **v0.3 Knowledge Map**: the cluster-first graph view.

See the open issues and `docs/adr/` for the design decisions behind each.

## Building from source

```sh
npm install
npm run lint
npm run typecheck
npm test                                   # JS tests (Jest)
(cd android && ./gradlew :app:testDebugUnitTest)   # Kotlin engine tests (JUnit)
npm run build                              # produces build/outputs/SuperDigest.snplg
```

Install the `.snplg` on the device from Settings → Apps → Plugins.

## License

MIT. See [LICENSE](LICENSE).
