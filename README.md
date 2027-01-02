# SuperDigest

<img src="assets/logo.svg" alt="SuperDigest" width="88" align="right">

[![CI](https://github.com/j-raghavan/sn-superdigest/actions/workflows/ci.yml/badge.svg)](https://github.com/j-raghavan/sn-superdigest/actions/workflows/ci.yml)
![Coverage](https://img.shields.io/badge/coverage-97%25%2B-brightgreen)
![Platform](https://img.shields.io/badge/platform-Supernote-blue)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Release](https://img.shields.io/github/v/release/j-raghavan/sn-superdigest?include_prereleases)](https://github.com/j-raghavan/sn-superdigest/releases)

A plugin for Supernote that helps you make sense of your Digests together.

<p align="center">
  <img src="docs/screenshots/intro.gif" width="420" alt="A walk through SuperDigest">
</p>

Supernote's Digest is great at capturing passages: bracket some text in a PDF or
EPUB, recognize a bit of handwriting, type a note, and it lands in the Digest
app. But once I had a few hundred of them, the flat list stopped helping. I
could not see which ideas connected, which themes kept coming back, or where a
half-remembered snippet had come from. SuperDigest sits one level above Digest
and turns that pile into something I can actually work with.

It reads the digests I have already captured. It lets me:

- **Browse and search** every digest across categories and sources.
- **Find related digests**: for any snippet, the ones most like it, with a note
  on why they are related and a jump back to where each came from.
- **See recurring themes**: digests that circle the same idea, grouped together.
- **Explore the map**: a cluster-first knowledge graph of how my digests connect,
  three ways.
- **Recall**: Rediscover resurfaces older notes and Flashcards turn them into
  quick self-tests.
- **Export** to Markdown and JSON, so my digests stay mine.

It runs entirely on the device. No account, no cloud, no API key.

## A walk through the app

Screenshots from my own device, 17 digests across 4 themes it worked out on its
own. The home screen is a book-like, two-column reading page; the first run
tours every control; themes, search, connections, recall and a three-way
knowledge map sit on top.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-all-digests.png" width="190"><br><sub>Browse: a reading page</sub></td>
    <td align="center"><img src="docs/screenshots/02-more-menu.png" width="190"><br><sub>The More menu</sub></td>
    <td align="center"><img src="docs/screenshots/03-help-welcome.png" width="190"><br><sub>First-run tour</sub></td>
    <td align="center"><img src="docs/screenshots/04-help-zoom-tabs.png" width="190"><br><sub>Tour: the tabs</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/05-help-zoom-search.png" width="190"><br><sub>Tour: search</sub></td>
    <td align="center"><img src="docs/screenshots/06-help-recap-map.png" width="190"><br><sub>Tour: annotated recap</sub></td>
    <td align="center"><img src="docs/screenshots/07-theme.png" width="190"><br><sub>A theme it found</sub></td>
    <td align="center"><img src="docs/screenshots/08-search.png" width="190"><br><sub>Search as you type</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/09-digest-detail.png" width="190"><br><sub>A digest in full</sub></td>
    <td align="center"><img src="docs/screenshots/10-connections.png" width="190"><br><sub>Connections, explained</sub></td>
    <td align="center"><img src="docs/screenshots/11-rediscover.png" width="190"><br><sub>Rediscover</sub></td>
    <td align="center"><img src="docs/screenshots/12-flashcards.png" width="190"><br><sub>Flashcards</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/13-map-tree.png" width="190"><br><sub>Map: tree</sub></td>
    <td align="center"><img src="docs/screenshots/14-map-graph.png" width="190"><br><sub>Map: graph</sub></td>
    <td align="center"><img src="docs/screenshots/14b-map-graph-passages.png" width="190"><br><sub>Graph: a theme's passages</sub></td>
    <td align="center"><img src="docs/screenshots/15-map-timeline.png" width="190"><br><sub>Map: timeline</sub></td>
  </tr>
</table>

A few things worth calling out. Themes are clustered and named automatically from
the words the digests share, I never tag anything by hand. Filler like "the" or
"de la" is left out of that in English, French, Spanish, German, Italian,
Portuguese and Dutch, so a theme is named for its subject. Related ideas lean on
the distinctive words two passages share, not the ones half the collection uses,
so the links stay meaningful, each with the reason it connects and a jump back to
its source. The map draws the collection three ways: a tree from a root out to a
branch per theme, a graph with the themes on spokes and cross-theme links
(dashed for suggested, solid for confirmed) that you can filter and drill into,
and a timeline that places a dot for every captured passage along a dated axis.
When the tree or graph gets crowded, a "Themes shown" slider thins it to an
overview: my own themes stay first, then pinned ones, then the largest.

<p align="center">
  <img src="docs/screenshots/tour.gif" width="320" alt="Every screen in SuperDigest"><br>
  <sub>Every screen, in sequence</sub>
</p>

## How it works

SuperDigest reads your live Digest collection straight from the device, through
the Supernote Knowledge app's content provider, so it is always current with no
manual export. If that live source is not available, you can import a `.snbak`
backup instead; both paths end at the same normalized entry, which keeps its
source (file, page, author, annotation) and feeds a small on-device index.
Relationships come from classic text analysis running locally, so there is
nothing to sign in to and nothing to send anywhere.

The heavy work runs in a native Kotlin engine, off the UI thread, so it stays
fast on a large collection. React Native handles only the screens. See
[`docs/adr`](docs/adr) for the decisions behind this.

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

## Credits

The hand-drawn arrows and lettering in the first-run tour and the annotated
overview are set in [Virgil](https://github.com/excalidraw/virgil), Excalidraw's
hand-drawn font, bundled at `scripts/fonts/Virgil-Regular.ttf` under the SIL Open
Font License 1.1 (see
[`scripts/fonts/Virgil-OFL.txt`](scripts/fonts/Virgil-OFL.txt)).

## License

MIT. See [LICENSE](LICENSE).
