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
import {Cluster, Digest, SearchResult, engine} from '../native/engine';
import {groupByCategory} from '../domain/grouping';
import {countLabel} from '../domain/relations';
import {openSource, pickBackup} from '../native/host';
import TabStrip, {Tab} from './TabStrip';
import DigestCard from './DigestCard';
import RelatedPanel from './RelatedPanel';
import KnowledgeTree from './KnowledgeTree';
import DigestDetail from './DigestDetail';
import {COLORS, RADIUS, SPACE} from './theme';

const ALL = 'all';
const MAP = 'map';

// The home screen is a ring binder. Divider tabs run down the left edge (All, one
// per discovered theme, and the Map); the selected tab opens its page across the
// rest of the screen. A theme page shows its digests in a two-column grid; the
// Map page shows the knowledge map. On open it reads the live Digest collection
// automatically; Import is the fallback when the live provider is unavailable.
export default function HomeScreen(): React.JSX.Element {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [themes, setThemes] = useState<Cluster[]>([]);
  const [selected, setSelected] = useState<string>(ALL);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [detail, setDetail] = useState<Digest | null>(null);
  const [related, setRelated] = useState<Digest | null>(null);

  const load = useCallback(async () => {
    const [all, nodes] = await Promise.all([engine.all(), engine.map()]);
    setDigests(all);
    setThemes(nodes.map(node => node.cluster));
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
  const activeTheme = useMemo<Cluster | undefined>(() => {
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
          <Pressable testID="superdigest-import" onPress={onImport} disabled={busy}>
            <Text style={styles.action}>{busy ? 'Working...' : 'Import'}</Text>
          </Pressable>
          <Pressable testID="superdigest-close" onPress={close}>
            <Text style={styles.action}>Close</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.tabColumn}>
          <TabStrip tabs={tabs} selectedKey={selected} onSelect={onSelectTab} />
        </View>
        <BinderRings />
        <View style={styles.page}>
          {selected === MAP ? (
            <KnowledgeTree themes={themes} onOpen={setDetail} />
          ) : (
            <Page
              digests={digests}
              theme={activeTheme}
              query={query}
              results={results}
              onSearch={onSearch}
              onOpen={setDetail}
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
  onSearch,
  onOpen,
}: {
  digests: Digest[];
  theme: Cluster | undefined;
  query: string;
  results: SearchResult[];
  onSearch: (text: string) => void;
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  const searching = query.trim() !== '';
  const title = searching ? 'Search' : theme ? theme.label || 'Theme' : 'All digests';
  const total = searching ? results.length : theme ? theme.members.length : digests.length;
  const summary = !searching && theme ? theme.summary : '';

  return (
    <ScrollView testID="superdigest-list" style={styles.list}>
      <TextInput
        testID="superdigest-search"
        style={styles.search}
        placeholder="Search digests"
        placeholderTextColor={COLORS.muted}
        value={query}
        onChangeText={onSearch}
      />
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.pageCount}>{countLabel(total, 'digest')}</Text>
      </View>
      {summary !== '' ? (
        <Text style={styles.pageSummary} numberOfLines={2}>
          {summary}
        </Text>
      ) : null}
      <View style={styles.pageRule} />
      <Body
        digests={digests}
        theme={theme}
        searching={searching}
        results={results}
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
  onOpen,
}: {
  digests: Digest[];
  theme: Cluster | undefined;
  searching: boolean;
  results: SearchResult[];
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  if (searching) {
    return results.length === 0 ? (
      <Message text="No matches" />
    ) : (
      <Grid items={results.map(result => result.digest)} onOpen={onOpen} />
    );
  }
  if (theme) {
    return <Grid items={theme.members} onOpen={onOpen} />;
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
          <Grid items={group.digests} onOpen={onOpen} />
        </View>
      ))}
    </>
  );
}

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
        <View key={digest.id} style={styles.cell}>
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
  search: {
    margin: SPACE.lg,
    marginBottom: 0,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: 8,
    fontSize: 16,
    color: COLORS.ink,
  },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
  },
  pageTitle: {flex: 1, fontSize: 30, fontWeight: '600', color: COLORS.ink},
  pageCount: {marginLeft: SPACE.md, fontSize: 15, color: COLORS.muted},
  pageSummary: {paddingHorizontal: SPACE.lg, marginTop: SPACE.xs, fontSize: 15, color: COLORS.muted},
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
  empty: {alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  emptyTitle: {fontSize: 20, fontWeight: '600', color: COLORS.ink},
  emptyHint: {marginTop: SPACE.sm, fontSize: 15, color: COLORS.muted, textAlign: 'center'},
});
