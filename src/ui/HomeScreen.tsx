import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {
  Cluster,
  Digest,
  Flashcard,
  Progress,
  SearchResult,
  Theme,
  engine,
} from '../native/engine';
import {groupByCategory} from '../domain/grouping';
import {countLabel} from '../domain/relations';
import {keywordTerms, queryTerms} from '../domain/highlight';
import {openSource, pickBackup} from '../native/host';
import TabStrip, {Tab} from './TabStrip';
import ThemesList from './ThemesList';
import DigestCard from './DigestCard';
import BinderRings from './BinderRings';
import RelatedPanel from './RelatedPanel';
import KnowledgeTree from './KnowledgeTree';
import KnowledgeGraph from './KnowledgeGraph';
import KnowledgeTimeline from './KnowledgeTimeline';
import ThemeSlider from './ThemeSlider';
import HelpOverlay from './HelpOverlay';
import LoadingOverlay from './LoadingOverlay';
import DigestDetail from './DigestDetail';
import DigestActionsPanel from './DigestActionsPanel';
import SelectionActionsPanel from './SelectionActionsPanel';
import {COLORS, RADIUS, SPACE} from './theme';
import {APP_VERSION} from '../version';

const ALL = 'all';
const THEMES = 'themes';
const MAP = 'map';
// The map and graph show at most this many themes for legibility (matching the
// engine's MapLayout cap); every theme stays reachable through the tabs.
const MAP_CAP = 15;
// Wait this long after the last keystroke before searching, so typing on e-ink
// does not trigger a refresh per character.
export const SEARCH_DEBOUNCE_MS = 300;
// How many recent searches to remember and offer as quick chips.
const RECENT_MAX = 5;
// A shared empty terms array for the browse views, so a digest card's props stay
// referentially stable between renders and React.memo can skip re-rendering it.
const NO_TERMS: string[] = [];
// Render roughly a screen of rows up front, then fill in the rest as the list
// scrolls, so opening a large collection never mounts every card at once.
const INITIAL_ROWS = 12;
const WINDOW_SIZE = 7;

// The home screen is a ring binder. Divider tabs run down the left edge (All, one
// per discovered theme, and the Map); the selected tab opens its page across the
// rest of the screen. A theme page shows its digests in a two-column grid; the
// Map page shows the knowledge map. On open it reads the live Digest collection
// automatically; Import is the fallback when the live provider is unavailable.
export default function HomeScreen(): React.JSX.Element {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [selected, setSelected] = useState<string>(ALL);
  const [busy, setBusy] = useState(false);
  const [themesLoading, setThemesLoading] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [detail, setDetail] = useState<Digest | null>(null);
  const [related, setRelated] = useState<Digest | null>(null);
  // The digest whose actions panel is open (from a long press on a card): keywords,
  // filing into a theme, and removal.
  const [actions, setActions] = useState<Digest | null>(null);
  // The ids the reader has picked for a bulk action (null when not selecting), and
  // whether the bulk actions panel is open over that selection.
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [selectionPanel, setSelectionPanel] = useState(false);
  const [columns, setColumns] = useState<1 | 2>(2);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // A transient banner with an Undo, used after a reversible action (removing a
  // digest), so the reader can take it straight back.
  const [undo, setUndo] = useState<{text: string; onUndo: () => void} | null>(
    null,
  );
  const [mapMode, setMapMode] = useState<'tree' | 'graph' | 'timeline'>('tree');
  // How many themes the tree and graph draw. Null means all of them, so an
  // untouched map keeps up as themes finish loading; a chosen limit is kept.
  const [mapLimit, setMapLimit] = useState<number | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [scope, setScope] = useState<'theme' | 'all'>('all');
  const [rediscover, setRediscover] = useState<Digest[] | null>(null);
  const [cards, setCards] = useState<Flashcard[] | null>(null);
  const [help, setHelp] = useState(false);
  // The plugin's own install directory, where the "help seen" marker lives so it
  // resets on reinstall (see engine.helpSeen). Resolved once on mount.
  const pluginDir = useRef<string | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The latest active query, read by refresh so it can re-run an in-progress
  // search against freshly reloaded digests without taking query as a dependency
  // (which would re-fire the mount effect on every keystroke). runSearch itself is
  // stable, so refresh can depend on it directly.
  const queryRef = useRef('');
  // The signature of the theme currently open (null when the user is not on a
  // theme page), read by loadThemes so a reload keeps the user on the same theme
  // by signature rather than by a position that reclustering can shuffle.
  const activeThemeSigRef = useRef<string | null>(null);
  // Monotonic id for the in-flight search. Every search (and every clear or tab
  // switch that replaces the results) bumps it; a search applies its results only
  // if its id is still current, so a slow older request cannot land on top of a
  // newer query's results when it resolves last.
  const searchSeq = useRef(0);

  // Reading the digests is fast; turning them into themes is the slow
  // clustering pass. So load them separately: show the digests the moment they
  // are read, then cluster in the background rather than holding the whole
  // launch behind it.
  const loadDigests = useCallback(async () => {
    setDigests(await engine.all());
  }, []);

  const loadThemes = useCallback(async () => {
    setThemesLoading(true);
    try {
      const next = await engine.themes();
      setThemes(next);
      // If a theme page is open, keep the user on that theme by signature: the
      // selection is stored as a position (theme-N), so a reclustered order would
      // otherwise silently open a different theme under the same index, where a
      // rename or pin would hit the wrong one. If the theme is gone, fall back to
      // the Themes index rather than a stale or wrong page.
      const signature = activeThemeSigRef.current;
      if (signature !== null) {
        const index = next.findIndex(theme => theme.signature === signature);
        setSelected(index >= 0 ? `theme-${index}` : THEMES);
      }
    } finally {
      setThemesLoading(false);
    }
  }, []);

  // The actual search: run the query, show its results, and remember it (newest
  // first, de-duplicated, capped) so it can be offered again. Declared before
  // refresh so refresh can re-run it; stable (no deps), so it does not re-fire the
  // mount effect.
  const runSearch = useCallback(async (text: string) => {
    const trimmed = text.trim();
    const seq = ++searchSeq.current;
    const found = await engine.search(trimmed);
    // A newer search, clear or tab switch happened while this one was in flight:
    // drop this stale result so it cannot overwrite what the user is now seeing.
    if (seq !== searchSeq.current) {
      return;
    }
    setResults(found);
    setRecent(prev =>
      [trimmed, ...prev.filter(entry => entry !== trimmed)].slice(
        0,
        RECENT_MAX,
      ),
    );
  }, []);

  // manual is true only when the user asked for the refresh (More > Refresh), so
  // the automatic one on mount stays silent while a tap always says what happened:
  // the live provider can be unavailable (older firmware, or permission withheld),
  // and without a word a tap on a still e-ink screen reads as broken.
  const refresh = useCallback(
    async (manual = false) => {
      setBusy(true);
      let failed = false;
      let count = 0;
      let listReloaded = false;
      try {
        count = await engine.refresh();
      } catch {
        // Live provider unavailable (older firmware, or permission withheld):
        // fall through and still show whatever the engine holds.
        failed = true;
      }
      try {
        // Always sync the list to the engine's current records, success or
        // failure: on a failed live read the engine still holds the last good
        // load or an imported backup, so a fresh mount must not fall back to an
        // empty "No digests yet".
        await loadDigests();
        listReloaded = true;
      } catch {
        // Could not read the list from the engine: keep what is on screen.
        failed = true;
      } finally {
        setBusy(false);
      }
      if (manual) {
        setNotice(
          failed
            ? "Couldn't refresh. Showing your loaded digests."
            : `Refreshed. ${count} digest${count === 1 ? '' : 's'}.`,
        );
      }
      // Themes and any active search follow only once the displayed list has
      // reloaded, so the browse list, the themes and the search results never
      // show different generations of data. loadThemes is not awaited: clustering
      // fills in afterward instead of blocking.
      if (listReloaded) {
        loadThemes();
        if (queryRef.current.trim() !== '') {
          runSearch(queryRef.current);
        }
      }
    },
    [loadDigests, loadThemes, runSearch],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Keep queryRef in step with the live query (see its declaration for why).
  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  // The user-driven refresh, from the More menu: close the menu and refresh with
  // feedback. Distinct from the silent automatic refresh on mount.
  const onRefresh = useCallback(() => {
    setMenuOpen(false);
    refresh(true);
  }, [refresh]);

  // Follow the engine's progress through a load, so the loading overlay can show
  // how far a large import has got instead of a still screen. Subscribed for the
  // life of the screen; each update replaces the last.
  useEffect(() => engine.onProgress(setProgress), []);

  // Drop the last progress once the work is done and the overlay is gone, so the
  // next load starts from a clean slate rather than the previous run's final bar.
  useEffect(() => {
    if (!busy) {
      setProgress(null);
    }
  }, [busy]);

  // Open the tour on its own the first time SuperDigest is used after an install.
  // The marker is kept in the plugin's own directory, so a reinstall shows it
  // again (the directory is replaced on install); private storage is the
  // fallback when the host cannot say where the plugin lives.
  useEffect(() => {
    PluginManager.getPluginDirPath().then(dir => {
      pluginDir.current = dir ?? null;
      engine.helpSeen(pluginDir.current).then(seen => {
        if (!seen) {
          setHelp(true);
        }
      });
    });
  }, []);

  const openHelp = useCallback(() => {
    setMenuOpen(false);
    setHelp(true);
  }, []);

  const closeHelp = useCallback(() => {
    setHelp(false);
    engine.markHelpSeen(pluginDir.current);
  }, []);

  const onImport = useCallback(async () => {
    setMenuOpen(false);
    const path = await pickBackup();
    if (path === null) {
      return;
    }
    setBusy(true);
    try {
      await engine.importBackup(path);
      await loadDigests();
    } finally {
      setBusy(false);
    }
    loadThemes();
  }, [loadDigests, loadThemes]);

  const onExport = useCallback(async (asMarkdown: boolean) => {
    setMenuOpen(false);
    setBusy(true);
    try {
      const path = await engine.exportDigests(asMarkdown);
      setNotice(`Exported to ${path}`);
    } finally {
      setBusy(false);
    }
  }, []);

  // Resurface a spread of older digests for the user to revisit.
  const onRediscover = useCallback(async () => {
    setMenuOpen(false);
    setRediscover(await engine.rediscover());
  }, []);

  // Build cloze-deletion flashcards for active recall.
  const onFlashcards = useCallback(async () => {
    setMenuOpen(false);
    setCards(await engine.flashcards());
  }, []);

  const onExportResearch = useCallback(async () => {
    setMenuOpen(false);
    setBusy(true);
    try {
      const path = await engine.exportResearch();
      setNotice(`Exported to ${path}`);
    } finally {
      setBusy(false);
    }
  }, []);

  // Rename keeps the theme where it is, so only the themes list refreshes. Pin
  // reorders the themes (pinned float to the front), so after it we reselect the
  // same theme by its signature to keep the user on it.
  const onRenameTheme = useCallback(async (signature: string, name: string) => {
    await engine.renameTheme(signature, name);
    setThemes(await engine.themes());
  }, []);

  const onPinTheme = useCallback(async (signature: string, pin: boolean) => {
    await engine.pinTheme(signature, pin);
    const next = await engine.themes();
    setThemes(next);
    const index = next.findIndex(theme => theme.signature === signature);
    setSelected(index >= 0 ? `theme-${index}` : ALL);
  }, []);

  // Merging folds two themes into one whose identity is the smaller signature, so
  // we land on the merged theme. Unmerging splits them; the part that kept the
  // group's identity (that smaller signature) is where we land.
  const reselectBySignature = useCallback(
    (list: Theme[], signature: string) => {
      const index = list.findIndex(theme => theme.signature === signature);
      setSelected(index >= 0 ? `theme-${index}` : ALL);
    },
    [],
  );

  const onMergeTheme = useCallback(
    async (a: string, b: string) => {
      await engine.mergeThemes(a, b);
      const next = await engine.themes();
      setThemes(next);
      reselectBySignature(next, a < b ? a : b);
    },
    [reselectBySignature],
  );

  const onUnmergeTheme = useCallback(
    async (signature: string) => {
      await engine.unmergeTheme(signature);
      const next = await engine.themes();
      setThemes(next);
      reselectBySignature(next, signature);
    },
    [reselectBySignature],
  );

  // Every custom-theme edit persists through the bridge, which rejects (and rolls
  // the change back) when the write fails. Run each edit through this guard so a
  // failed save surfaces as a notice and nothing on screen claims a change that was
  // not saved; a true return lets the caller go on to reload and reselect.
  const saveThemes = useCallback(
    async (edit: () => Promise<void>): Promise<boolean> => {
      try {
        await edit();
        return true;
      } catch {
        setNotice("Couldn't save your themes. Nothing was changed.");
        return false;
      }
    },
    [],
  );

  // Custom themes: the user's own. Creating one from the Themes index opens it so
  // they can start filling it; the other actions just reload the themes, which
  // re-runs the overlay so the lists, map and graph all reflect the change.
  const onCreateCustomTheme = useCallback(
    async (name: string) => {
      let id = '';
      await saveThemes(async () => {
        id = await engine.createCustomTheme(name);
      });
      const next = await engine.themes();
      setThemes(next);
      const index = next.findIndex(theme => theme.signature === id);
      setSelected(index >= 0 ? `theme-${index}` : THEMES);
    },
    [saveThemes],
  );

  // A saved-search theme, created from the current search: save the query, clear
  // the search box, and open the new theme so its live matches are there to see.
  const onCreateSearchTheme = useCallback(
    async (name: string, searchQuery: string): Promise<boolean> => {
      let id = '';
      const saved = await saveThemes(async () => {
        id = await engine.createSearchTheme(name, searchQuery);
      });
      // On a failed save leave the search exactly as it was, so the query, its
      // results and the proposed name are all still there for a retry.
      if (!saved) {
        return false;
      }
      const next = await engine.themes();
      setThemes(next);
      setQuery('');
      searchSeq.current++;
      setResults([]);
      const index = next.findIndex(theme => theme.signature === id);
      setSelected(index >= 0 ? `theme-${index}` : THEMES);
      return true;
    },
    [saveThemes],
  );

  const onRenameCustomTheme = useCallback(
    async (id: string, name: string) => {
      await saveThemes(() => engine.renameCustomTheme(id, name));
      const next = await engine.themes();
      setThemes(next);
      reselectBySignature(next, id);
    },
    [saveThemes, reselectBySignature],
  );

  const onDeleteCustomTheme = useCallback(
    async (id: string) => {
      await saveThemes(() => engine.deleteCustomTheme(id));
      setThemes(await engine.themes());
      // The theme is gone (or, on a failed save, unchanged and still in the list);
      // either way fall back to the Themes index rather than a stale page.
      setSelected(THEMES);
    },
    [saveThemes],
  );

  // Membership edits come from a digest's detail, which sits over a theme page.
  // Reload through loadThemes so it re-anchors the open theme by its signature:
  // changing membership can reorder the themes or empty an automatic one, and a
  // plain setThemes would leave the position-based selection pointing at a
  // different theme once the detail closes.
  const onAddToCustomTheme = useCallback(
    async (id: string, digestId: string) => {
      await saveThemes(() => engine.addToCustomTheme(id, digestId));
      await loadThemes();
    },
    [saveThemes, loadThemes],
  );

  const onRemoveFromCustomTheme = useCallback(
    async (id: string, digestId: string) => {
      await saveThemes(() => engine.removeFromCustomTheme(id, digestId));
      await loadThemes();
    },
    [saveThemes, loadThemes],
  );

  // Create a theme and drop this idea straight into it, without leaving the
  // digest the user is looking at.
  const onCreateCustomThemeWith = useCallback(
    async (name: string, digestId: string) => {
      // One bridge call, one save: the theme and its first member are created and
      // persisted together, so a failed write leaves neither behind (no orphan
      // empty theme that a retry would then duplicate).
      await saveThemes(async () => {
        await engine.createCustomThemeWith(name, digestId);
      });
      await loadThemes();
    },
    [saveThemes, loadThemes],
  );

  // Run a digest edit that the bridge may reject (and roll back) on a failed
  // write. On rejection it surfaces [failNotice] and returns false, so nothing on
  // screen claims a change that was not saved; a true return lets the caller go on.
  const runSaving = useCallback(
    async (edit: () => Promise<void>, failNotice: string): Promise<boolean> => {
      try {
        await edit();
        return true;
      } catch {
        setNotice(failNotice);
        return false;
      }
    },
    [],
  );

  // After a keyword edit, re-read the digests and refresh the two places that may
  // hold the edited one (the open actions panel and the open detail), so the
  // keyword appears or disappears there at once. Themes are left alone: a user
  // keyword is search-only and never reshapes them.
  const refreshDigest = useCallback(async (id: string) => {
    const all = await engine.all();
    setDigests(all);
    const updated = all.find(digest => digest.id === id);
    if (updated) {
      setActions(current => (current && current.id === id ? updated : current));
      setDetail(current => (current && current.id === id ? updated : current));
    }
  }, []);

  const onAddKeyword = useCallback(
    async (id: string, keyword: string) => {
      const saved = await runSaving(
        () => engine.addKeyword(id, keyword),
        "Couldn't save the keyword. Nothing was changed.",
      );
      if (saved) {
        await refreshDigest(id);
      }
    },
    [runSaving, refreshDigest],
  );

  const onRemoveKeyword = useCallback(
    async (id: string, keyword: string) => {
      const saved = await runSaving(
        () => engine.removeKeyword(id, keyword),
        "Couldn't save the keyword. Nothing was changed.",
      );
      if (saved) {
        await refreshDigest(id);
      }
    },
    [runSaving, refreshDigest],
  );

  // Remove a digest from SuperDigest (a reversible soft delete). Closes the panels
  // that were showing it, reloads the digests and themes it left, and offers an
  // Undo that puts it straight back.
  const onRemoveDigest = useCallback(
    async (id: string) => {
      const saved = await runSaving(
        () => engine.hideDigest(id),
        "Couldn't remove the digest. Nothing was changed.",
      );
      if (!saved) {
        return;
      }
      setActions(null);
      setDetail(current => (current && current.id === id ? null : current));
      await loadDigests();
      await loadThemes();
      setUndo({
        text: 'Removed from SuperDigest.',
        onUndo: async () => {
          setUndo(null);
          const back = await runSaving(
            () => engine.unhideDigest(id),
            "Couldn't restore the digest. Nothing was changed.",
          );
          if (back) {
            await loadDigests();
            await loadThemes();
          }
        },
      });
    },
    [runSaving, loadDigests, loadThemes],
  );

  // Enter multi-select seeded with the digest whose actions panel is open, closing
  // that panel: the reader picks more cards, then applies one action to them all.
  const onSelectMultiple = useCallback((id: string) => {
    setActions(null);
    setSelection(new Set([id]));
  }, []);

  // Add or drop a card from the selection as it is tapped in selection mode.
  const onToggleSelect = useCallback((digest: Digest) => {
    setSelection(prev => {
      if (prev === null) {
        return prev;
      }
      const next = new Set(prev);
      if (next.has(digest.id)) {
        next.delete(digest.id);
      } else {
        next.add(digest.id);
      }
      return next;
    });
  }, []);

  // Leave selection mode and close the bulk panel (after an action, or on Cancel).
  const exitSelection = useCallback(() => {
    setSelection(null);
    setSelectionPanel(false);
  }, []);

  // The picked ids as a plain array, the shape the bulk engine calls take. Derived
  // on every render (an empty array when nothing is selected), so the handlers read
  // it without re-checking the selection, and the Apply button is already disabled
  // when it is empty, so a bulk action never runs on nothing.
  const selectedIds = useMemo(
    () => (selection ? Array.from(selection) : []),
    [selection],
  );

  // The bulk actions, each applied to the whole selection in one engine call (one
  // write, one rebuild), then clearing the selection once it lands. A failed save
  // surfaces a notice and leaves the selection so it can be retried.
  const onBulkAddKeyword = useCallback(
    async (keyword: string) => {
      const saved = await runSaving(
        () => engine.addKeywordToMany(selectedIds, keyword),
        "Couldn't save the keyword. Nothing was changed.",
      );
      if (saved) {
        await loadDigests();
        exitSelection();
      }
    },
    [selectedIds, runSaving, loadDigests, exitSelection],
  );

  const onBulkAddToTheme = useCallback(
    async (themeId: string) => {
      const saved = await saveThemes(() =>
        engine.addManyToCustomTheme(themeId, selectedIds),
      );
      if (saved) {
        await loadThemes();
        exitSelection();
      }
    },
    [selectedIds, saveThemes, loadThemes, exitSelection],
  );

  const onBulkCreateThemeWith = useCallback(
    async (name: string) => {
      const saved = await saveThemes(async () => {
        await engine.createCustomThemeWithMany(name, selectedIds);
      });
      if (saved) {
        await loadThemes();
        exitSelection();
      }
    },
    [selectedIds, saveThemes, loadThemes, exitSelection],
  );

  // A reversible bulk removal: hide the whole selection, reload what it left, and
  // offer one Undo that restores every removed digest at once.
  const onBulkRemove = useCallback(async () => {
    const ids = selectedIds;
    const saved = await runSaving(
      () => engine.hideDigests(ids),
      "Couldn't remove the digests. Nothing was changed.",
    );
    if (!saved) {
      return;
    }
    exitSelection();
    await loadDigests();
    await loadThemes();
    setUndo({
      text: `Removed ${ids.length} digest${ids.length === 1 ? '' : 's'}.`,
      onUndo: async () => {
        setUndo(null);
        const back = await runSaving(
          () => engine.unhideDigests(ids),
          "Couldn't restore the digests. Nothing was changed.",
        );
        if (back) {
          await loadDigests();
          await loadThemes();
        }
      },
    });
  }, [selectedIds, runSaving, loadDigests, loadThemes, exitSelection]);

  // A keystroke updates the box at once but defers the search, so holding a key
  // or typing fast does not refresh the e-ink screen on every character.
  const onSearch = useCallback(
    (text: string) => {
      setQuery(text);
      if (searchTimer.current) {
        clearTimeout(searchTimer.current);
      }
      if (text.trim() === '') {
        // Clearing the box retires any in-flight search so its late result does
        // not repopulate the list the user just emptied.
        searchSeq.current++;
        setResults([]);
        return;
      }
      searchTimer.current = setTimeout(
        () => runSearch(text),
        SEARCH_DEBOUNCE_MS,
      );
    },
    [runSearch],
  );

  // Re-run a remembered search immediately (no debounce; the user tapped it).
  const onRecent = useCallback(
    (text: string) => {
      setQuery(text);
      runSearch(text);
    },
    [runSearch],
  );

  const onSelectTab = useCallback((key: string) => {
    setSelected(key);
    setQuery('');
    // Switching tabs clears the results, so retire any in-flight search too.
    searchSeq.current++;
    setResults([]);
    setScope('all');
  }, []);

  const onOpenSource = useCallback((digest: Digest) => {
    openSource(digest);
  }, []);

  // The rail is three fixed tabs now: All, the Themes index, and the Map. A
  // single theme is opened from the index (selected becomes theme-N) rather than
  // living on the rail, so hundreds of themes stay navigable.
  const tabs: Tab[] = useMemo(
    () => [
      {key: ALL, label: 'All', count: digests.length},
      {key: THEMES, label: 'Themes', count: themes.length},
      {key: MAP, label: 'Map'},
    ],
    [digests.length, themes.length],
  );
  const activeTheme = useMemo<Theme | undefined>(() => {
    const match = /^theme-(\d+)$/.exec(selected);
    return match ? themes[Number(match[1])] : undefined;
  }, [selected, themes]);
  // The user's own themes, offered on each digest so it can be filed into one.
  const customThemes = useMemo(
    () => themes.filter(theme => theme.custom),
    [themes],
  );
  const mapTotal = Math.min(themes.length, MAP_CAP);
  const mapShown = Math.min(mapLimit ?? mapTotal, mapTotal);
  const treeThemes = useMemo(
    () => themes.slice(0, mapShown),
    [themes, mapShown],
  );
  // One slider for both the tree and the graph, so they share the setting. The
  // top stop means "all" rather than today's count, so it follows a later change.
  const themeSlider = (
    <ThemeSlider
      value={mapShown}
      total={mapTotal}
      onChange={next => setMapLimit(next === mapTotal ? null : next)}
    />
  );
  // Keep the ref loadThemes reads in step with the open theme's signature, so a
  // reload can re-find it by signature without loadThemes depending on state.
  useEffect(() => {
    activeThemeSigRef.current = activeTheme?.signature ?? null;
  }, [activeTheme]);
  // A theme page highlights the Themes tab it was opened from.
  const railKey = selected.startsWith('theme-') ? THEMES : selected;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Text style={styles.brand}>SuperDigest</Text>
          <Text style={styles.version} testID="superdigest-version">
            v{APP_VERSION}
          </Text>
        </View>
        <View style={styles.actions}>
          <Text style={styles.count}>
            {countLabel(digests.length, 'digest')} ·{' '}
            {themesLoading
              ? 'finding themes…'
              : countLabel(themes.length, 'theme')}
          </Text>
          <Pressable
            testID="superdigest-more"
            onPress={() => setMenuOpen(open => !open)}>
            <Text style={styles.action}>{busy ? 'Working...' : 'More'}</Text>
          </Pressable>
          <Pressable testID="superdigest-close" onPress={close}>
            <Text style={styles.action}>Close</Text>
          </Pressable>
        </View>
      </View>
      {menuOpen ? (
        <Pressable
          style={styles.menuBackdrop}
          testID="superdigest-menu-backdrop"
          onPress={() => setMenuOpen(false)}
        />
      ) : null}
      {menuOpen ? (
        <View style={styles.menu} testID="superdigest-menu">
          <Pressable
            testID="superdigest-refresh"
            onPress={onRefresh}
            disabled={busy}>
            <Text style={styles.menuItem}>Refresh</Text>
          </Pressable>
          <Pressable
            testID="superdigest-import"
            onPress={onImport}
            disabled={busy}>
            <Text style={styles.menuItem}>Import backup</Text>
          </Pressable>
          <Pressable testID="superdigest-menu-help" onPress={openHelp}>
            <Text style={styles.menuItem}>Help</Text>
          </Pressable>
          <Pressable
            testID="superdigest-rediscover"
            onPress={onRediscover}
            disabled={busy}>
            <Text style={styles.menuItem}>Rediscover</Text>
          </Pressable>
          <Pressable
            testID="superdigest-flashcards"
            onPress={onFlashcards}
            disabled={busy}>
            <Text style={styles.menuItem}>Flashcards</Text>
          </Pressable>
          <Pressable
            testID="superdigest-export-md"
            onPress={() => onExport(true)}
            disabled={busy}>
            <Text style={styles.menuItem}>Export Markdown</Text>
          </Pressable>
          <Pressable
            testID="superdigest-export-json"
            onPress={() => onExport(false)}
            disabled={busy}>
            <Text style={styles.menuItem}>Export JSON</Text>
          </Pressable>
          <Pressable
            testID="superdigest-export-research"
            onPress={onExportResearch}
            disabled={busy}>
            <Text style={styles.menuItem}>Export research doc</Text>
          </Pressable>
        </View>
      ) : null}
      {notice !== null ? (
        <Pressable
          testID="superdigest-notice"
          style={styles.notice}
          onPress={() => setNotice(null)}>
          <Text style={styles.noticeText} numberOfLines={2}>
            {notice}
          </Text>
          <Text style={styles.noticeDismiss}>Dismiss</Text>
        </Pressable>
      ) : null}
      {undo !== null ? (
        <View style={styles.notice} testID="superdigest-undo">
          <Text style={styles.noticeText} numberOfLines={2}>
            {undo.text}
          </Text>
          <Pressable
            testID="superdigest-undo-action"
            onPress={undo.onUndo}
            hitSlop={SPACE.md}>
            <Text style={styles.noticeDismiss}>Undo</Text>
          </Pressable>
        </View>
      ) : null}
      {selection !== null ? (
        <View style={styles.notice} testID="superdigest-selection-bar">
          <Text style={styles.noticeText}>
            {selection.size} selected. Tap digests to pick more.
          </Text>
          <View style={styles.selectionActions}>
            <Pressable
              testID="superdigest-selection-apply"
              onPress={() => setSelectionPanel(true)}
              disabled={selection.size === 0}
              hitSlop={SPACE.md}>
              <Text
                style={
                  selection.size === 0
                    ? styles.selectionDisabled
                    : styles.noticeDismiss
                }>
                Apply
              </Text>
            </Pressable>
            <Pressable
              testID="superdigest-selection-cancel"
              onPress={exitSelection}
              hitSlop={SPACE.md}>
              <Text style={styles.noticeDismiss}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.body}>
        <View style={styles.tabColumn}>
          <TabStrip tabs={tabs} selectedKey={railKey} onSelect={onSelectTab} />
        </View>
        <BinderRings />
        <View style={styles.page}>
          {selected === MAP ? (
            themesLoading && themes.length === 0 ? (
              <Message text="Finding themes…" />
            ) : (
              <View style={styles.mapArea}>
                <View style={styles.mapModes}>
                  <Pressable
                    testID="superdigest-map-tree"
                    onPress={() => setMapMode('tree')}>
                    <Text
                      style={
                        mapMode === 'tree'
                          ? styles.mapModeOn
                          : styles.mapModeOff
                      }>
                      Tree
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="superdigest-map-graph"
                    onPress={() => setMapMode('graph')}>
                    <Text
                      style={
                        mapMode === 'graph'
                          ? styles.mapModeOn
                          : styles.mapModeOff
                      }>
                      Graph
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="superdigest-map-timeline"
                    onPress={() => setMapMode('timeline')}>
                    <Text
                      style={
                        mapMode === 'timeline'
                          ? styles.mapModeOn
                          : styles.mapModeOff
                      }>
                      Timeline
                    </Text>
                  </Pressable>
                </View>
                {mapMode === 'tree' ? (
                  <>
                    {themeSlider}
                    <KnowledgeTree themes={treeThemes} onOpen={setDetail} />
                  </>
                ) : mapMode === 'graph' ? (
                  <KnowledgeGraph
                    themes={themes}
                    limit={mapLimit ?? undefined}
                    header={themeSlider}
                    onOpenTheme={index => onSelectTab(`theme-${index}`)}
                  />
                ) : (
                  <KnowledgeTimeline
                    themes={themes}
                    onOpenTheme={index => onSelectTab(`theme-${index}`)}
                  />
                )}
              </View>
            )
          ) : selected === THEMES ? (
            <ThemesList
              themes={themes}
              onOpen={index => onSelectTab(`theme-${index}`)}
              onCreate={onCreateCustomTheme}
            />
          ) : (
            <Page
              digests={digests}
              theme={activeTheme}
              query={query}
              results={results}
              columns={columns}
              onToggleColumns={() => setColumns(c => (c === 2 ? 1 : 2))}
              onSearch={onSearch}
              onOpen={setDetail}
              onLongPress={setActions}
              selectable={selection !== null}
              selectedIds={selection}
              onToggleSelect={onToggleSelect}
              onBack={() => onSelectTab(THEMES)}
              themes={themes}
              onRenameTheme={onRenameTheme}
              onPinTheme={onPinTheme}
              onMergeTheme={onMergeTheme}
              onUnmergeTheme={onUnmergeTheme}
              onRenameCustomTheme={onRenameCustomTheme}
              onDeleteCustomTheme={onDeleteCustomTheme}
              onCreateSearchTheme={onCreateSearchTheme}
              scope={scope}
              onToggleScope={() =>
                setScope(s => (s === 'theme' ? 'all' : 'theme'))
              }
              recent={recent}
              onRecent={onRecent}
            />
          )}
        </View>
      </View>
      {/* Panels cover the screen but sit on top of the browse view rather than
          replacing it, so its list stays mounted and keeps its scroll position
          while a digest is open. Source order is the stacking order: cards at
          the back, then rediscover, the digest detail, and related on top. */}
      {cards ? (
        <View style={styles.overlay}>
          <FlashcardsPanel cards={cards} onClose={() => setCards(null)} />
        </View>
      ) : null}
      {rediscover ? (
        <View style={styles.overlay}>
          <RediscoverPanel
            digests={rediscover}
            onClose={() => setRediscover(null)}
            onOpen={setDetail}
          />
        </View>
      ) : null}
      {detail ? (
        <View style={styles.overlay}>
          <DigestDetail
            digest={detail}
            onClose={() => setDetail(null)}
            onRelated={setRelated}
            onOpenSource={onOpenSource}
            onOpenDigest={setDetail}
            customThemes={customThemes}
            onAddToCustomTheme={onAddToCustomTheme}
            onRemoveFromCustomTheme={onRemoveFromCustomTheme}
            onCreateCustomThemeWith={onCreateCustomThemeWith}
          />
        </View>
      ) : null}
      {related ? (
        <View style={styles.overlay}>
          <RelatedPanel
            digest={related}
            onClose={() => setRelated(null)}
            onJump={setRelated}
          />
        </View>
      ) : null}
      {actions ? (
        <DigestActionsPanel
          digest={actions}
          customThemes={customThemes}
          onAddKeyword={keyword => onAddKeyword(actions.id, keyword)}
          onRemoveKeyword={keyword => onRemoveKeyword(actions.id, keyword)}
          onAddToTheme={onAddToCustomTheme}
          onRemoveFromTheme={onRemoveFromCustomTheme}
          onCreateThemeWith={onCreateCustomThemeWith}
          onSelectMultiple={() => onSelectMultiple(actions.id)}
          onRemove={() => onRemoveDigest(actions.id)}
          onClose={() => setActions(null)}
        />
      ) : null}
      {selection !== null && selectionPanel ? (
        <SelectionActionsPanel
          count={selection.size}
          customThemes={customThemes}
          onAddKeyword={onBulkAddKeyword}
          onAddToTheme={onBulkAddToTheme}
          onCreateThemeWith={onBulkCreateThemeWith}
          onRemove={onBulkRemove}
          onClose={() => setSelectionPanel(false)}
        />
      ) : null}
      {help ? <HelpOverlay onClose={closeHelp} /> : null}
      {busy ? <LoadingOverlay progress={progress ?? undefined} /> : null}
    </View>
  );
}

function Page({
  digests,
  theme,
  query,
  results,
  columns,
  onToggleColumns,
  onSearch,
  onOpen,
  onLongPress,
  selectable,
  selectedIds,
  onToggleSelect,
  onBack,
  themes,
  onRenameTheme,
  onPinTheme,
  onMergeTheme,
  onUnmergeTheme,
  onRenameCustomTheme,
  onDeleteCustomTheme,
  onCreateSearchTheme,
  scope,
  onToggleScope,
  recent,
  onRecent,
}: {
  digests: Digest[];
  theme: Theme | undefined;
  query: string;
  results: SearchResult[];
  columns: 1 | 2;
  onToggleColumns: () => void;
  onSearch: (text: string) => void;
  onOpen: (digest: Digest) => void;
  onLongPress: (digest: Digest) => void;
  selectable: boolean;
  selectedIds: Set<string> | null;
  onToggleSelect: (digest: Digest) => void;
  onBack: () => void;
  themes: Theme[];
  onRenameTheme: (signature: string, name: string) => void;
  onPinTheme: (signature: string, pin: boolean) => void;
  onMergeTheme: (a: string, b: string) => void;
  onUnmergeTheme: (signature: string) => void;
  onRenameCustomTheme: (id: string, name: string) => void;
  onDeleteCustomTheme: (id: string) => void;
  onCreateSearchTheme: (name: string, query: string) => Promise<boolean>;
  scope: 'theme' | 'all';
  onToggleScope: () => void;
  recent: string[];
  onRecent: (query: string) => void;
}): React.JSX.Element {
  const searching = query.trim() !== '';
  const terms = useMemo(() => queryTerms(query), [query]);
  // When a theme is open and the scope is this theme, keep only results that
  // belong to it; otherwise search spans the whole collection. These are
  // memoized so the row list the grid builds from a stable results array is not
  // rebuilt on every unrelated render.
  const memberIds = useMemo(
    () => (theme ? new Set(theme.members.map(member => member.id)) : null),
    [theme],
  );
  const scoped = useMemo(
    () =>
      scope === 'theme' && memberIds
        ? results.filter(result => memberIds.has(result.digest.id))
        : results,
    [scope, memberIds, results],
  );
  const title = searching
    ? 'Search'
    : theme
    ? theme.label || 'Theme'
    : 'All digests';
  const total = searching
    ? scoped.length
    : theme
    ? theme.members.length
    : digests.length;
  const summary = !searching && theme ? theme.summary : '';
  // Merge only folds automatic themes together; a custom theme is not a cluster
  // the engine can merge into, so it is never offered as a destination.
  const otherThemes = theme
    ? themes.filter(
        other => other.signature !== theme.signature && !other.custom,
      )
    : [];

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [merging, setMerging] = useState(false);
  const [savingSearch, setSavingSearch] = useState(false);
  const [searchName, setSearchName] = useState('');
  // Guards the saved-search Save against a double tap: a ref so a second tap sees
  // it set in the same tick, before any re-render. Reset in a finally, so a failed
  // save (or one that leaves the box open) can be retried.
  const savingSearchInFlight = useRef(false);
  // Leave rename and merge modes whenever the shown theme changes (switching tabs).
  const signature = theme?.signature;
  useEffect(() => {
    setEditing(false);
    setMerging(false);
  }, [signature]);
  // Drop the save-as-theme box whenever it is no longer offered (the search was
  // cleared, or narrowed to this theme), so it does not reopen half-filled.
  useEffect(() => {
    if (!(searching && scope === 'all')) {
      setSavingSearch(false);
      setSearchName('');
    }
  }, [searching, scope]);

  return (
    <View testID="superdigest-list" style={styles.list}>
      <View style={styles.searchRow}>
        <TextInput
          testID="superdigest-search"
          style={styles.search}
          placeholder="Search digests"
          placeholderTextColor={COLORS.muted}
          value={query}
          onChangeText={onSearch}
        />
        {theme && searching ? (
          <Pressable
            testID="superdigest-search-scope"
            style={styles.searchClear}
            onPress={onToggleScope}>
            <Text style={styles.searchClearText}>
              {scope === 'theme' ? 'This theme' : 'All themes'}
            </Text>
          </Pressable>
        ) : null}
        {query !== '' ? (
          <Pressable
            testID="superdigest-search-clear"
            style={styles.searchClear}
            onPress={() => onSearch('')}>
            <Text style={styles.searchClearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {searching && scope === 'all' ? (
        savingSearch ? (
          <View style={styles.saveSearchRow} testID="superdigest-save-search-row">
            <TextInput
              testID="superdigest-save-search-name"
              style={styles.saveSearchInput}
              value={searchName}
              onChangeText={setSearchName}
              placeholder="Name this saved search"
              placeholderTextColor={COLORS.muted}
              autoFocus
            />
            <Pressable
              testID="superdigest-save-search-save"
              style={styles.searchClear}
              onPress={async () => {
                const name = searchName.trim();
                if (name === '' || savingSearchInFlight.current) {
                  return;
                }
                savingSearchInFlight.current = true;
                try {
                  // Clear and close only once the save succeeds; on failure the box
                  // stays open with the name so the user can simply try again.
                  if (await onCreateSearchTheme(name, query.trim())) {
                    setSearchName('');
                    setSavingSearch(false);
                  }
                } finally {
                  savingSearchInFlight.current = false;
                }
              }}>
              <Text style={styles.searchClearText}>Save</Text>
            </Pressable>
            <Pressable
              testID="superdigest-save-search-cancel"
              style={styles.searchClear}
              onPress={() => {
                setSearchName('');
                setSavingSearch(false);
              }}>
              <Text style={styles.searchClearText}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            testID="superdigest-save-search"
            style={styles.saveSearchButton}
            onPress={() => setSavingSearch(true)}>
            <Text style={styles.searchClearText}>
              Save this search as a theme
            </Text>
          </Pressable>
        )
      ) : null}
      {query === '' && recent.length > 0 ? (
        <View style={styles.recentRow} testID="superdigest-recent">
          <Text style={styles.recentLabel}>Recent</Text>
          {recent.map(entry => (
            <Pressable
              key={entry}
              testID={`superdigest-recent-${entry}`}
              style={styles.recentChip}
              onPress={() => onRecent(entry)}>
              <Text style={styles.recentChipText}>{entry}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.pageHeader}>
        {theme && !searching ? (
          <Pressable
            testID="superdigest-theme-back"
            style={styles.pageBack}
            onPress={onBack}>
            <Text style={styles.pageBackText}>‹ Themes</Text>
          </Pressable>
        ) : null}
        <Text style={styles.pageTitle} numberOfLines={1}>
          {title}
        </Text>
        <Pressable testID="superdigest-columns" onPress={onToggleColumns}>
          <Text style={styles.pageToggle}>
            {columns === 2 ? 'Switch to one column' : 'Switch to two columns'}
          </Text>
        </Pressable>
        <Text style={styles.pageCount}>{countLabel(total, 'digest')}</Text>
      </View>
      {theme && !searching ? (
        <View style={styles.themeControls} testID="superdigest-theme-controls">
          {editing ? (
            <>
              <TextInput
                testID="superdigest-theme-name"
                style={styles.themeNameInput}
                value={draft}
                onChangeText={setDraft}
                placeholder="Theme name"
                placeholderTextColor={COLORS.muted}
                autoFocus
              />
              <Pressable
                testID="superdigest-theme-save"
                onPress={() => {
                  if (theme.custom) {
                    onRenameCustomTheme(theme.signature, draft);
                  } else {
                    onRenameTheme(theme.signature, draft);
                  }
                  setEditing(false);
                }}>
                <Text style={styles.themeAction}>Save</Text>
              </Pressable>
              <Pressable
                testID="superdigest-theme-cancel"
                onPress={() => setEditing(false)}>
                <Text style={styles.themeAction}>Cancel</Text>
              </Pressable>
            </>
          ) : merging ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              testID="superdigest-theme-merge-list">
              <Text style={styles.themeMergeLabel}>Merge into</Text>
              {otherThemes.map(other => (
                <Pressable
                  key={other.signature}
                  testID={`superdigest-theme-merge-${other.signature}`}
                  onPress={() => {
                    onMergeTheme(theme.signature, other.signature);
                    setMerging(false);
                  }}>
                  <Text style={styles.themeAction} numberOfLines={1}>
                    {other.label || 'Theme'}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                testID="superdigest-theme-merge-cancel"
                onPress={() => setMerging(false)}>
                <Text style={styles.themeAction}>Cancel</Text>
              </Pressable>
            </ScrollView>
          ) : theme.custom ? (
            <>
              <Pressable
                testID="superdigest-theme-rename"
                onPress={() => {
                  setDraft(theme.label);
                  setEditing(true);
                }}>
                <Text style={styles.themeAction}>Rename</Text>
              </Pressable>
              <Pressable
                testID="superdigest-theme-delete"
                onPress={() => onDeleteCustomTheme(theme.signature)}>
                <Text style={styles.themeAction}>Delete</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                testID="superdigest-theme-rename"
                onPress={() => {
                  setDraft(theme.label);
                  setEditing(true);
                }}>
                <Text style={styles.themeAction}>Rename</Text>
              </Pressable>
              <Pressable
                testID="superdigest-theme-pin"
                onPress={() => onPinTheme(theme.signature, !theme.pinned)}>
                <Text
                  style={
                    theme.pinned ? styles.themePinned : styles.themeAction
                  }>
                  {theme.pinned ? 'Pinned' : 'Pin'}
                </Text>
              </Pressable>
              {theme.merged ? (
                <Pressable
                  testID="superdigest-theme-unmerge"
                  onPress={() => onUnmergeTheme(theme.signature)}>
                  <Text style={styles.themeAction}>Unmerge</Text>
                </Pressable>
              ) : otherThemes.length > 0 ? (
                <Pressable
                  testID="superdigest-theme-merge"
                  onPress={() => setMerging(true)}>
                  <Text style={styles.themeAction}>Merge</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      ) : null}
      {summary !== '' ? (
        <View style={styles.summaryBlock}>
          <Text style={styles.summaryCaption}>Representative excerpt</Text>
          <Text style={styles.pageSummary} numberOfLines={3}>
            {summary}
          </Text>
        </View>
      ) : null}
      <View style={styles.pageRule} />
      <Body
        digests={digests}
        theme={theme}
        searching={searching}
        results={scoped}
        columns={columns}
        onOpen={onOpen}
        onLongPress={onLongPress}
        selectable={selectable}
        selectedIds={selectedIds}
        onToggleSelect={onToggleSelect}
        terms={terms}
      />
    </View>
  );
}

// One row of the browse list: a category heading, or a run of up to `columns`
// digests shown side by side. Flattening the page into rows lets the list
// virtualize, so only the rows on screen are mounted rather than every card.
type Row =
  | {kind: 'head'; key: string; label: string}
  | {kind: 'cells'; key: string; cells: Digest[]};

// Group a flat list of digests into rows of at most `size` for the grid.
function chunk(items: Digest[], size: number): Digest[][] {
  const rows: Digest[][] = [];
  for (let start = 0; start < items.length; start += size) {
    rows.push(items.slice(start, start + size));
  }
  return rows;
}

// Flatten the current view into list rows. A search or an open theme is a flat
// run of digests; the All view keeps its category headings, each heading becoming
// its own row so the list can virtualize straight past it.
function buildRows(
  digests: Digest[],
  theme: Cluster | undefined,
  searching: boolean,
  results: SearchResult[],
  columns: 1 | 2,
): Row[] {
  // A row's key is its first digest's id: every digest sits in exactly one row,
  // so the key is unique and follows the content if the collection is reordered
  // or filtered, which lets the list reconcile rows rather than rebuild them.
  if (searching) {
    return chunk(
      results.map(result => result.digest),
      columns,
    ).map((cells): Row => ({kind: 'cells', key: `r-${cells[0].id}`, cells}));
  }
  if (theme) {
    return chunk(theme.members, columns).map(
      (cells): Row => ({kind: 'cells', key: `r-${cells[0].id}`, cells}),
    );
  }
  const rows: Row[] = [];
  groupByCategory(digests).forEach(group => {
    rows.push({
      kind: 'head',
      key: `h-${group.category}`,
      label: `${group.label} (${group.digests.length})`,
    });
    chunk(group.digests, columns).forEach(cells => {
      rows.push({kind: 'cells', key: `r-${cells[0].id}`, cells});
    });
  });
  return rows;
}

function Body({
  digests,
  theme,
  searching,
  results,
  columns,
  onOpen,
  onLongPress,
  selectable,
  selectedIds,
  onToggleSelect,
  terms,
}: {
  digests: Digest[];
  theme: Cluster | undefined;
  searching: boolean;
  results: SearchResult[];
  columns: 1 | 2;
  onOpen: (digest: Digest) => void;
  onLongPress: (digest: Digest) => void;
  selectable: boolean;
  selectedIds: Set<string> | null;
  onToggleSelect: (digest: Digest) => void;
  terms: string[];
}): React.JSX.Element {
  // Build the rows once per change to the inputs, not on every render, so an
  // unrelated re-render (opening a card, the menu) does not reallocate the whole
  // row list. Computed before the early returns to obey the rules of hooks.
  const rows = useMemo(
    () => buildRows(digests, theme, searching, results, columns),
    [digests, theme, searching, results, columns],
  );
  // What the cards bold, memoized before the early returns to obey the rules of
  // hooks. Inside a theme it is that theme's own keywords, so each passage shows
  // the words that place it there; "All digests" has no theme, so nothing is
  // bolded (the stable empty array keeps the memoized cards from re-rendering).
  const themeTerms = useMemo(
    () => (theme ? keywordTerms(theme.keywords) : NO_TERMS),
    [theme],
  );
  // While searching, bold the query's terms (and underline them); otherwise bold
  // the theme's keywords only.
  const cellTerms = searching ? terms : themeTerms;
  // The list re-renders its rows only when data or extraData changes by reference.
  // selectedIds is replaced with a new Set on every toggle, so folding it in (with
  // the bolded terms and the mode) makes a pick or unpick repaint the checkboxes,
  // while a browse view with no selection keeps a stable value and the memoized cards.
  const extra = useMemo(
    () => ({cellTerms, selectable, selectedIds}),
    [cellTerms, selectable, selectedIds],
  );
  if (searching && results.length === 0) {
    return <Message text="No matches" />;
  }
  if (!searching && theme === undefined && digests.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No digests yet</Text>
        <Text style={styles.emptyHint}>
          Open the plugin with digests on your device, or import a backup.
        </Text>
      </View>
    );
  }
  return (
    <FlatList
      testID="superdigest-grid"
      style={styles.gridList}
      contentContainerStyle={styles.gridContent}
      data={rows}
      extraData={extra}
      keyExtractor={row => row.key}
      initialNumToRender={INITIAL_ROWS}
      windowSize={WINDOW_SIZE}
      // Explicitly off: it defaults to true on Android and is a known source of
      // blank cards there, which on e-ink would be hard to repaint. The render
      // window already bounds the mounted cards. Revisit once measured on device.
      removeClippedSubviews={false}
      renderItem={({item}) =>
        item.kind === 'head' ? (
          <Text style={styles.groupLabel}>{item.label}</Text>
        ) : (
          <View style={styles.gridRow}>
            {item.cells.map(cell => (
              <View
                key={cell.id}
                style={columns === 2 ? styles.cell : styles.cellWide}>
                <DigestCard
                  digest={cell}
                  onOpen={onOpen}
                  onLongPress={onLongPress}
                  terms={cellTerms}
                  underline={searching}
                  selectable={selectable}
                  selected={selectedIds?.has(cell.id) ?? false}
                  onToggleSelect={onToggleSelect}
                />
              </View>
            ))}
          </View>
        )
      }
    />
  );
}

// A plain single-column grid for the short Rediscover spread, which is never
// long enough to need the browse list's virtualization.
function Grid({
  items,
  onOpen,
}: {
  items: Digest[];
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  return (
    <View style={styles.grid}>
      {items.map(digest => (
        <View key={digest.id} style={styles.cellWide}>
          <DigestCard digest={digest} onOpen={onOpen} terms={NO_TERMS} />
        </View>
      ))}
    </View>
  );
}

// Resurfaces a spread of older digests so the user re-encounters them. Tapping
// one opens it; Back returns to the browse view.
function RediscoverPanel({
  digests,
  onClose,
  onOpen,
}: {
  digests: Digest[];
  onClose: () => void;
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.brand}>Rediscover</Text>
        <Pressable testID="superdigest-rediscover-back" onPress={onClose}>
          <Text style={styles.action}>Back</Text>
        </Pressable>
      </View>
      <View style={styles.body}>
        <BinderRings />
        <View style={styles.page}>
          {digests.length === 0 ? (
            <Message text="No digests to rediscover yet" />
          ) : (
            <ScrollView
              testID="superdigest-rediscover-list"
              style={styles.list}>
              <Text style={styles.rediscoverHint}>
                A spread of older notes, worth a second look.
              </Text>
              <Grid items={digests} onOpen={onOpen} />
            </ScrollView>
          )}
        </View>
      </View>
    </View>
  );
}

// Steps through cloze-deletion flashcards one at a time for active recall: the
// passage with a word hidden, a reveal, then the next card.
function FlashcardsPanel({
  cards,
  onClose,
}: {
  cards: Flashcard[];
  onClose: () => void;
}): React.JSX.Element {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const card = cards[index];

  const next = useCallback(() => {
    setRevealed(false);
    setIndex(i => Math.min(i + 1, cards.length - 1));
  }, [cards.length]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.brand}>Flashcards</Text>
        <Pressable testID="superdigest-flashcards-back" onPress={onClose}>
          <Text style={styles.action}>Back</Text>
        </Pressable>
      </View>
      <View style={styles.body}>
        <BinderRings />
        <View style={styles.page}>
          {card === undefined ? (
            <Message text="No flashcards yet" />
          ) : (
            <View style={styles.cardArea} testID="superdigest-flashcard">
              <Text style={styles.cardProgress}>
                Card {index + 1} of {cards.length}
              </Text>
              <ScrollView style={styles.cardScroll}>
                <Text style={styles.cardPrompt}>{card.prompt}</Text>
                {revealed ? (
                  <Text
                    style={styles.cardAnswer}
                    testID="superdigest-flashcard-answer">
                    {card.answer}
                  </Text>
                ) : null}
                <Text style={styles.cardSource}>{card.source}</Text>
              </ScrollView>
              <View style={styles.cardControls}>
                {revealed ? (
                  index < cards.length - 1 ? (
                    <Pressable
                      testID="superdigest-flashcard-next"
                      style={[styles.decision, styles.decisionPrimary]}
                      onPress={next}>
                      <Text style={styles.decisionPrimaryText}>Next</Text>
                    </Pressable>
                  ) : (
                    <Text
                      style={styles.cardDone}
                      testID="superdigest-flashcard-done">
                      That is the last card.
                    </Text>
                  )
                ) : (
                  <Pressable
                    testID="superdigest-flashcard-reveal"
                    style={[styles.decision, styles.decisionPrimary]}
                    onPress={() => setRevealed(true)}>
                    <Text style={styles.decisionPrimaryText}>Reveal</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function Message({text}: {text: string}): React.JSX.Element {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{text}</Text>
    </View>
  );
}

function close(): void {
  PluginManager.closePluginView();
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: COLORS.paper},
  // A panel shown over the browse view, covering it opaquely so the list
  // underneath keeps its scroll position without showing through.
  overlay: {...StyleSheet.absoluteFillObject, backgroundColor: COLORS.paper},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    backgroundColor: COLORS.fill,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.edge,
  },
  brandRow: {flexDirection: 'row', alignItems: 'baseline'},
  brand: {fontSize: 24, fontWeight: '700', color: COLORS.ink},
  version: {marginLeft: SPACE.sm, fontSize: 13, color: COLORS.muted},
  actions: {flexDirection: 'row', alignItems: 'center'},
  count: {fontSize: 15, color: COLORS.muted, marginRight: SPACE.lg},
  action: {fontSize: 17, color: COLORS.ink, marginLeft: SPACE.lg},
  // Catches a tap anywhere else so the menu closes, the way a menu should.
  menuBackdrop: {...StyleSheet.absoluteFillObject, zIndex: 9},
  menu: {
    position: 'absolute',
    top: 72,
    right: SPACE.lg,
    zIndex: 10,
    minWidth: 340,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.sm,
  },
  menuItem: {
    fontSize: 20,
    color: COLORS.ink,
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hair,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    backgroundColor: COLORS.ink,
  },
  noticeText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.paper,
    marginRight: SPACE.md,
  },
  noticeDismiss: {fontSize: 14, color: COLORS.paper, fontWeight: '700'},
  selectionActions: {flexDirection: 'row', alignItems: 'center', gap: SPACE.lg},
  selectionDisabled: {fontSize: 14, color: COLORS.muted, fontWeight: '700'},
  // The binder: tab strip, ring spine, then the page.
  body: {flex: 1, flexDirection: 'row', backgroundColor: COLORS.fill},
  tabColumn: {width: 74, flexShrink: 0},
  page: {
    flex: 1,
    marginVertical: SPACE.md,
    marginRight: SPACE.md,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: RADIUS,
    backgroundColor: COLORS.paper,
    overflow: 'hidden',
  },
  list: {flex: 1},
  cardArea: {flex: 1, padding: SPACE.xl},
  cardProgress: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: SPACE.lg,
  },
  cardScroll: {flex: 1},
  cardPrompt: {
    fontSize: 24,
    lineHeight: 36,
    color: COLORS.ink,
    marginBottom: SPACE.lg,
  },
  cardAnswer: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: SPACE.lg,
  },
  cardSource: {fontSize: 15, color: COLORS.muted, marginBottom: SPACE.lg},
  cardControls: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: SPACE.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.hair,
  },
  cardDone: {fontSize: 15, color: COLORS.muted},
  decision: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
  },
  decisionPrimary: {backgroundColor: COLORS.ink, borderColor: COLORS.ink},
  decisionPrimaryText: {fontSize: 17, color: COLORS.paper, fontWeight: '600'},
  rediscoverHint: {
    fontSize: 15,
    color: COLORS.muted,
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
  },
  mapArea: {flex: 1},
  mapModes: {
    flexDirection: 'row',
    gap: SPACE.lg,
    paddingHorizontal: SPACE.md,
    paddingTop: SPACE.sm,
  },
  mapModeOn: {fontSize: 15, fontWeight: '700', color: COLORS.ink},
  mapModeOff: {fontSize: 15, color: COLORS.muted},
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.lg,
  },
  search: {
    flex: 1,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: 8,
    fontSize: 16,
    color: COLORS.ink,
  },
  searchClear: {marginLeft: SPACE.md, paddingVertical: SPACE.sm},
  searchClearText: {fontSize: 15, color: COLORS.ink, fontWeight: '600'},
  saveSearchButton: {
    marginHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  saveSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  saveSearchInput: {
    flex: 1,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: 8,
    fontSize: 16,
    color: COLORS.ink,
  },
  recentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  recentLabel: {fontSize: 13, color: COLORS.muted, marginRight: SPACE.md},
  recentChip: {
    marginRight: SPACE.sm,
    marginBottom: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
  },
  recentChipText: {fontSize: 14, color: COLORS.ink},
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
  },
  pageBack: {marginRight: SPACE.md},
  pageBackText: {fontSize: 16, color: COLORS.ink, fontWeight: '600'},
  pageTitle: {flex: 1, fontSize: 30, fontWeight: '600', color: COLORS.ink},
  pageToggle: {
    marginLeft: SPACE.md,
    fontSize: 14,
    color: COLORS.ink,
    fontWeight: '600',
  },
  pageCount: {marginLeft: SPACE.md, fontSize: 15, color: COLORS.muted},
  themeControls: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  themeAction: {
    marginRight: SPACE.lg,
    fontSize: 15,
    color: COLORS.ink,
    fontWeight: '600',
  },
  themePinned: {
    marginRight: SPACE.lg,
    fontSize: 15,
    color: COLORS.muted,
    fontWeight: '600',
  },
  themeMergeLabel: {
    marginRight: SPACE.lg,
    fontSize: 15,
    color: COLORS.muted,
  },
  themeNameInput: {
    flex: 1,
    marginRight: SPACE.md,
    paddingVertical: SPACE.sm,
    paddingHorizontal: SPACE.md,
    fontSize: 16,
    color: COLORS.ink,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
  },
  summaryBlock: {paddingHorizontal: SPACE.lg, marginTop: SPACE.sm},
  summaryCaption: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  pageSummary: {
    marginTop: SPACE.xs,
    fontSize: 15,
    color: COLORS.muted,
    fontStyle: 'italic',
  },
  pageRule: {
    height: 1,
    backgroundColor: COLORS.edge,
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.md,
  },
  groupLabel: {
    paddingHorizontal: SPACE.lg,
    marginTop: SPACE.md,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.lg,
  },
  cell: {width: '48%'},
  cellWide: {width: '100%'},
  // The virtualized browse list fills the page under the fixed header; each row
  // lays its cells out the way the old wrapping grid did.
  gridList: {flex: 1},
  gridContent: {paddingBottom: SPACE.lg},
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
  },
  empty: {alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  emptyTitle: {fontSize: 20, fontWeight: '600', color: COLORS.ink},
  emptyHint: {
    marginTop: SPACE.sm,
    fontSize: 15,
    color: COLORS.muted,
    textAlign: 'center',
  },
});
