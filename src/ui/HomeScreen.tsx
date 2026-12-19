import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {Cluster, Digest, SearchResult, Theme, engine} from '../native/engine';
import {groupByCategory} from '../domain/grouping';
import {countLabel} from '../domain/relations';
import {openSource, pickBackup} from '../native/host';
import TabStrip, {Tab} from './TabStrip';
import DigestCard from './DigestCard';
import RelatedPanel from './RelatedPanel';
import KnowledgeTree from './KnowledgeTree';
import KnowledgeGraph from './KnowledgeGraph';
import DigestDetail from './DigestDetail';
import {COLORS, RADIUS, SPACE} from './theme';

const ALL = 'all';
const MAP = 'map';
// The map and graph show at most this many themes for legibility (matching the
// engine's MapLayout cap); every theme stays reachable through the tabs.
const MAP_CAP = 15;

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
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [detail, setDetail] = useState<Digest | null>(null);
  const [related, setRelated] = useState<Digest | null>(null);
  const [columns, setColumns] = useState<1 | 2>(2);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapMode, setMapMode] = useState<'tree' | 'graph'>('tree');

  const load = useCallback(async () => {
    const [all, themeList] = await Promise.all([engine.all(), engine.themes()]);
    setDigests(all);
    setThemes(themeList);
  }, []);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      await engine.refresh();
    } catch {
      // Live provider unavailable (older firmware, or permission withheld):
      // keep whatever is loaded and let the user import a backup instead.
    } finally {
      await load();
      setBusy(false);
    }
  }, [load]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const onImport = useCallback(async () => {
    setMenuOpen(false);
    const path = await pickBackup();
    if (path === null) {
      return;
    }
    setBusy(true);
    try {
      await engine.importBackup(path);
      await load();
    } finally {
      setBusy(false);
    }
  }, [load]);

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
  const reselectBySignature = useCallback((list: Theme[], signature: string) => {
    const index = list.findIndex(theme => theme.signature === signature);
    setSelected(index >= 0 ? `theme-${index}` : ALL);
  }, []);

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

  const onSearch = useCallback(async (text: string) => {
    setQuery(text);
    if (text.trim() === '') {
      setResults([]);
      return;
    }
    setResults(await engine.search(text));
  }, []);

  const onSelectTab = useCallback((key: string) => {
    setSelected(key);
    setQuery('');
    setResults([]);
  }, []);

  const onOpenSource = useCallback((digest: Digest) => {
    openSource(digest);
  }, []);

  const tabs: Tab[] = useMemo(
    () => [
      {key: ALL, label: 'All', count: digests.length},
      ...themes.map((theme, index) => ({
        key: `theme-${index}`,
        label: (theme.label || 'Theme').split(' · ')[0],
        count: theme.members.length,
      })),
      {key: MAP, label: 'Map'},
    ],
    [digests.length, themes],
  );
  const activeTheme = useMemo<Theme | undefined>(() => {
    const match = /^theme-(\d+)$/.exec(selected);
    return match ? themes[Number(match[1])] : undefined;
  }, [selected, themes]);

  if (related) {
    return (
      <RelatedPanel
        digest={related}
        onClose={() => setRelated(null)}
        onJump={setRelated}
      />
    );
  }
  if (detail) {
    return (
      <DigestDetail
        digest={detail}
        onClose={() => setDetail(null)}
        onRelated={setRelated}
        onOpenSource={onOpenSource}
        onOpenDigest={setDetail}
      />
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.brand}>SuperDigest</Text>
        <View style={styles.actions}>
          <Text style={styles.count}>
            {countLabel(digests.length, 'digest')} · {countLabel(themes.length, 'theme')}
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
        <View style={styles.menu} testID="superdigest-menu">
          <Pressable testID="superdigest-import" onPress={onImport} disabled={busy}>
            <Text style={styles.menuItem}>Import backup</Text>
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

      <View style={styles.body}>
        <View style={styles.tabColumn}>
          <TabStrip tabs={tabs} selectedKey={selected} onSelect={onSelectTab} />
        </View>
        <BinderRings />
        <View style={styles.page}>
          {selected === MAP ? (
            <View style={styles.mapArea}>
              <View style={styles.mapModes}>
                <Pressable testID="superdigest-map-tree" onPress={() => setMapMode('tree')}>
                  <Text style={mapMode === 'tree' ? styles.mapModeOn : styles.mapModeOff}>
                    Tree
                  </Text>
                </Pressable>
                <Pressable testID="superdigest-map-graph" onPress={() => setMapMode('graph')}>
                  <Text style={mapMode === 'graph' ? styles.mapModeOn : styles.mapModeOff}>
                    Graph
                  </Text>
                </Pressable>
              </View>
              {mapMode === 'tree' ? (
                <KnowledgeTree themes={themes.slice(0, MAP_CAP)} onOpen={setDetail} />
              ) : (
                <KnowledgeGraph onOpenTheme={index => onSelectTab(`theme-${index}`)} />
              )}
            </View>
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
              themes={themes}
              onRenameTheme={onRenameTheme}
              onPinTheme={onPinTheme}
              onMergeTheme={onMergeTheme}
              onUnmergeTheme={onUnmergeTheme}
            />
          )}
        </View>
      </View>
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
  themes,
  onRenameTheme,
  onPinTheme,
  onMergeTheme,
  onUnmergeTheme,
}: {
  digests: Digest[];
  theme: Theme | undefined;
  query: string;
  results: SearchResult[];
  columns: 1 | 2;
  onToggleColumns: () => void;
  onSearch: (text: string) => void;
  onOpen: (digest: Digest) => void;
  themes: Theme[];
  onRenameTheme: (signature: string, name: string) => void;
  onPinTheme: (signature: string, pin: boolean) => void;
  onMergeTheme: (a: string, b: string) => void;
  onUnmergeTheme: (signature: string) => void;
}): React.JSX.Element {
  const searching = query.trim() !== '';
  const title = searching ? 'Search' : theme ? theme.label || 'Theme' : 'All digests';
  const total = searching ? results.length : theme ? theme.members.length : digests.length;
  const summary = !searching && theme ? theme.summary : '';
  const otherThemes = theme
    ? themes.filter(other => other.signature !== theme.signature)
    : [];

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [merging, setMerging] = useState(false);
  // Leave rename and merge modes whenever the shown theme changes (switching tabs).
  const signature = theme?.signature;
  useEffect(() => {
    setEditing(false);
    setMerging(false);
  }, [signature]);

  return (
    <ScrollView testID="superdigest-list" style={styles.list}>
      <View style={styles.searchRow}>
        <TextInput
          testID="superdigest-search"
          style={styles.search}
          placeholder="Search digests"
          placeholderTextColor={COLORS.muted}
          value={query}
          onChangeText={onSearch}
        />
        {query !== '' ? (
          <Pressable
            testID="superdigest-search-clear"
            style={styles.searchClear}
            onPress={() => onSearch('')}>
            <Text style={styles.searchClearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle} numberOfLines={1}>
          {title}
        </Text>
        <Pressable testID="superdigest-columns" onPress={onToggleColumns}>
          <Text style={styles.pageToggle}>
            {columns === 2 ? 'One column' : 'Two columns'}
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
                  onRenameTheme(theme.signature, draft);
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
                <Text style={theme.pinned ? styles.themePinned : styles.themeAction}>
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
        results={results}
        columns={columns}
        onOpen={onOpen}
      />
    </ScrollView>
  );
}

function Body({
  digests,
  theme,
  searching,
  results,
  columns,
  onOpen,
}: {
  digests: Digest[];
  theme: Cluster | undefined;
  searching: boolean;
  results: SearchResult[];
  columns: 1 | 2;
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  if (searching) {
    return results.length === 0 ? (
      <Message text="No matches" />
    ) : (
      <Grid items={results.map(result => result.digest)} columns={columns} onOpen={onOpen} />
    );
  }
  if (theme) {
    return <Grid items={theme.members} columns={columns} onOpen={onOpen} />;
  }
  if (digests.length === 0) {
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
    <>
      {groupByCategory(digests).map(group => (
        <View key={group.category} style={styles.group}>
          <Text style={styles.groupLabel}>
            {group.label} ({group.digests.length})
          </Text>
          <Grid items={group.digests} columns={columns} onOpen={onOpen} />
        </View>
      ))}
    </>
  );
}

function Grid({
  items,
  columns,
  onOpen,
}: {
  items: Digest[];
  columns: 1 | 2;
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  return (
    <View style={styles.grid}>
      {items.map(digest => (
        <View key={digest.id} style={columns === 2 ? styles.cell : styles.cellWide}>
          <DigestCard digest={digest} onOpen={onOpen} />
        </View>
      ))}
    </View>
  );
}

function BinderRings(): React.JSX.Element {
  return (
    <View style={styles.rings} testID="superdigest-rings">
      {[0, 1, 2, 3, 4, 5].map(index => (
        <View key={index} style={styles.ring} />
      ))}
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
  brand: {fontSize: 24, fontWeight: '700', color: COLORS.ink},
  actions: {flexDirection: 'row', alignItems: 'center'},
  count: {fontSize: 15, color: COLORS.muted, marginRight: SPACE.lg},
  action: {fontSize: 17, color: COLORS.ink, marginLeft: SPACE.lg},
  menu: {
    position: 'absolute',
    top: 64,
    right: SPACE.lg,
    zIndex: 10,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
  },
  menuItem: {fontSize: 16, color: COLORS.ink, paddingVertical: SPACE.sm},
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    backgroundColor: COLORS.ink,
  },
  noticeText: {flex: 1, fontSize: 14, color: COLORS.paper, marginRight: SPACE.md},
  noticeDismiss: {fontSize: 14, color: COLORS.paper, fontWeight: '700'},
  // The binder: tab strip, ring spine, then the page.
  body: {flex: 1, flexDirection: 'row', backgroundColor: COLORS.fill},
  tabColumn: {width: 74, flexShrink: 0},
  rings: {width: 30, flexShrink: 0, alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: SPACE.xl},
  ring: {
    width: 26,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
  },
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
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
  },
  pageTitle: {flex: 1, fontSize: 30, fontWeight: '600', color: COLORS.ink},
  pageToggle: {marginLeft: SPACE.md, fontSize: 14, color: COLORS.ink, fontWeight: '600'},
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
  pageSummary: {marginTop: SPACE.xs, fontSize: 15, color: COLORS.muted, fontStyle: 'italic'},
  pageRule: {height: 1, backgroundColor: COLORS.edge, marginHorizontal: SPACE.lg, marginTop: SPACE.md},
  group: {marginTop: SPACE.sm},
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
  empty: {alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  emptyTitle: {fontSize: 20, fontWeight: '600', color: COLORS.ink},
  emptyHint: {marginTop: SPACE.sm, fontSize: 15, color: COLORS.muted, textAlign: 'center'},
});
