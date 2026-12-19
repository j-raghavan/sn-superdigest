# SuperDigest

<img src="assets/logo.svg" alt="SuperDigest" width="88" align="right">

A plugin for Supernote that helps you make sense of your Digests together.

![A walk through SuperDigest](docs/screenshots/intro.gif)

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

These are screenshots from my own device, 17 digests across 4 themes it worked
out on its own.

### A reading page, not a list

![All digests](docs/screenshots/01-all-digests.png)

The home screen is a ring binder. Curved divider tabs run down the left edge,
one per section, with the label set vertically through the middle like a printed
index tab, and the selected tab filled dark. The page on the right lays the
digests out in a two-column serif grid with the source and page under each
passage, so it reads like a page of a book rather than a settings list. A
"handwritten" badge marks the digests that came from my own annotations, and a
column toggle gives me a wider single column when I want it.

### Everything else is in the More menu

![The More menu](docs/screenshots/02-more-menu.png)

More is where the rest lives: import a backup, open the tour again, Rediscover,
Flashcards, and three exports (Markdown, JSON, and a longer research document).
The menu closes as soon as I tap anywhere else.

### A tour the first time I open it

![Welcome](docs/screenshots/03-help-welcome.png)
![The tabs, zoomed in](docs/screenshots/04-help-zoom-tabs.png)
![Search, zoomed in](docs/screenshots/05-help-zoom-search.png)
![The whole screen, annotated](docs/screenshots/06-help-recap-map.png)

The first time I open the plugin it walks me through the screen one control at a
time. Each card zooms into a single button or area, says what it does, and lets
me move at my own pace with Back and Next, or Skip whenever I have seen enough.
The last card pulls back and shows the whole screen annotated. It sizes itself to
the device, comes back after I reinstall, and I can reopen it any time from More.

### Themes it finds on its own

![A theme page](docs/screenshots/07-theme.png)

SuperDigest clusters the digests by the terms they share and names each cluster
from its top keywords, here AI Trends, Machine Learning, Artificial Intelligence,
and Self Supervision. Opening a theme shows a representative excerpt and just
that theme's digests, and I can Rename, Pin, or Merge a theme. I never tag
anything by hand; the themes appear and update as the collection changes.

### Search

![Search](docs/screenshots/08-search.png)

A search box filters the whole collection as I type, over the passage text, my
own notes, and the sources together, and highlights the matched term in each hit.

### Every digest, in full, with its links

![Digest detail](docs/screenshots/09-digest-detail.png)
![Connections, explained](docs/screenshots/10-connections.png)

Opening a digest shows the full passage, its annotations, and a set of related
ideas, each with the reason it connects and a jump back to its source. "Explore
connections" opens the full view, grouped into across sources and same document,
where I can confirm a link or dismiss it. The suggestions lean on the
distinctive words two passages share, not the ones half the collection uses, so
the links stay meaningful.

### Rediscover and Flashcards

![Rediscover](docs/screenshots/11-rediscover.png)
![Flashcards](docs/screenshots/12-flashcards.png)

Rediscover pulls a spread of older notes back up for a second look. Flashcards
blank a key term from a passage so I can try to recall it, then reveal the answer.

### A knowledge map, three ways

![Tree](docs/screenshots/13-map-tree.png)
![Graph](docs/screenshots/14-map-graph.png)
![A theme's passages in the graph](docs/screenshots/14b-map-graph-passages.png)
![Timeline](docs/screenshots/15-map-timeline.png)

The Map tab draws the collection three ways. Tree runs from a SuperDigest root
out to a branch per theme. Graph puts the collection at the hub with the themes
on spokes and cross-theme links between them, dashed for suggested and solid for
confirmed, with a filter to narrow to just one kind. Tapping a theme drops into
its own passages, ringed around the theme, and tapping one traces its
connections and counts the related passages that sit in other themes. Timeline
lays each theme along a dated axis, a dot for every captured passage over a faint
line for the theme's span, so I can see when the reading in a theme actually
happened.

### Every screen

![Every screen in SuperDigest](docs/screenshots/tour.gif)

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
