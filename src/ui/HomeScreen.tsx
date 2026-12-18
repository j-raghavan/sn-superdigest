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
import {openSource, pickBackup} from '../native/host';
import NavigationRail, {RailItem} from './NavigationRail';
import DigestCard from './DigestCard';
import RelatedPanel from './RelatedPanel';
import KnowledgeTree from './KnowledgeTree';
import DigestDetail from './DigestDetail';
import {COLORS, SPACE} from './theme';

const ALL = 'all';

// The home screen is a two-column browser on the golden ratio. The left column
// (the minor section) holds the themes SuperDigest discovered on top and the
// interactive knowledge map underneath; the right column shows the digests for
// the selected theme as cards. On open it reads the live Digest collection
// automatically; Import is the fallback when the live provider is unavailable.
// Search, the map (which expands to full screen), and a digest's related digests
// sit on top.
export default function HomeScreen(): React.JSX.Element {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [themes, setThemes] = useState<Cluster[]>([]);
  const [selected, setSelected] = useState<string>(ALL);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [mapFull, setMapFull] = useState(false);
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

  const onSelectRail = useCallback((key: string) => {
    setSelected(key);
    setQuery('');
    setResults([]);
  }, []);

  const onOpenTheme = useCallback((index: number) => {
    setSelected(`theme-${index}`);
    setQuery('');
    setResults([]);
  }, []);

  const onOpenSource = useCallback((digest: Digest) => {
    openSource(digest);
  }, []);

  const themeItems: RailItem[] = useMemo(
    () =>
      themes.map((theme, index) => ({
        key: `theme-${index}`,
        label: theme.label || 'Theme',
        count: theme.members.length,
      })),
    [themes],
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
          <Pressable
            testID="superdigest-import"
            onPress={onImport}
            disabled={busy}>
            <Text style={styles.action}>{busy ? 'Working...' : 'Import'}</Text>
          </Pressable>
          <Pressable testID="superdigest-close" onPress={close}>
            <Text style={styles.action}>Close</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.panes}>
        <View style={styles.leftColumn}>
          <View style={styles.railArea}>
            <NavigationRail
              allItem={{key: ALL, label: 'All', count: digests.length}}
              themes={themeItems}
              selectedKey={selected}
              onSelect={onSelectRail}
            />
          </View>
          <KnowledgeTree
            themes={themes}
            fullScreen={false}
            onToggleFullScreen={() => setMapFull(true)}
            onSelectTheme={onOpenTheme}
          />
        </View>
        <View style={styles.pane}>
          <PaneHeader
            title={activeTheme ? activeTheme.label || 'Theme' : 'All digests'}
            summary={activeTheme ? activeTheme.summary : ''}
          />
          <TextInput
            testID="superdigest-search"
            style={styles.search}
            placeholder="Search digests"
            placeholderTextColor={COLORS.muted}
            value={query}
            onChangeText={onSearch}
          />
          <Content
            digests={digests}
            theme={activeTheme}
            query={query}
            results={results}
            onOpen={setDetail}
          />
        </View>
      </View>

      {mapFull ? (
        <KnowledgeTree
          themes={themes}
          fullScreen
          onToggleFullScreen={() => setMapFull(false)}
          onSelectTheme={onOpenTheme}
        />
      ) : null}
    </View>
  );
}

function PaneHeader({
  title,
  summary,
}: {
  title: string;
  summary: string;
}): React.JSX.Element {
  return (
    <View style={styles.paneHeader}>
      <Text style={styles.paneTitle} numberOfLines={1}>
        {title}
      </Text>
      {summary !== '' ? (
        <Text style={styles.paneSummary} numberOfLines={2}>
          {summary}
        </Text>
      ) : null}
    </View>
  );
}

function Content({
  digests,
  theme,
  query,
  results,
  onOpen,
}: {
  digests: Digest[];
  theme: Cluster | undefined;
  query: string;
  results: SearchResult[];
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  if (query.trim() !== '') {
    if (results.length === 0) {
      return <Message text="No matches" />;
    }
    return (
      <ScrollView testID="superdigest-results" style={styles.list}>
        <View style={styles.listInner}>
          {results.map(result => (
            <DigestCard
              key={result.digest.id}
              digest={result.digest}
              onOpen={onOpen}
            />
          ))}
        </View>
      </ScrollView>
    );
  }

  if (theme) {
    return (
      <ScrollView testID="superdigest-list" style={styles.list}>
        <View style={styles.listInner}>
          {theme.members.map(digest => (
            <DigestCard key={digest.id} digest={digest} onOpen={onOpen} />
          ))}
        </View>
      </ScrollView>
    );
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
    <ScrollView testID="superdigest-list" style={styles.list}>
      <View style={styles.listInner}>
        {groupByCategory(digests).map(group => (
          <View key={group.category} style={styles.group}>
            <Text style={styles.groupLabel}>
              {group.label} ({group.digests.length})
            </Text>
            {group.digests.map(digest => (
              <DigestCard key={digest.id} digest={digest} onOpen={onOpen} />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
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
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  brand: {fontSize: 24, fontWeight: '700', color: COLORS.ink},
  actions: {flexDirection: 'row'},
  action: {fontSize: 17, color: COLORS.ink, marginLeft: SPACE.lg},
  // The two columns on the golden ratio: the left (minor) is 0.382 of the width,
  // the right (major) 0.618, expressed as relative flex.
  panes: {flex: 1, flexDirection: 'row'},
  leftColumn: {
    flex: 382,
    borderRightWidth: 1,
    borderRightColor: COLORS.line,
  },
  railArea: {flex: 1},
  pane: {flex: 618},
  paneHeader: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
    paddingBottom: SPACE.sm,
  },
  paneTitle: {fontSize: 22, fontWeight: '700', color: COLORS.ink},
  paneSummary: {marginTop: SPACE.xs, fontSize: 15, color: COLORS.muted},
  search: {
    marginHorizontal: SPACE.lg,
    marginBottom: SPACE.md,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 8,
    fontSize: 17,
    color: COLORS.ink,
  },
  list: {flex: 1},
  listInner: {paddingHorizontal: SPACE.lg, paddingBottom: SPACE.xl},
  group: {marginBottom: SPACE.sm},
  groupLabel: {
    marginTop: SPACE.sm,
    marginBottom: SPACE.sm,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  empty: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  emptyTitle: {fontSize: 20, fontWeight: '600', color: COLORS.ink},
  emptyHint: {
    marginTop: SPACE.sm,
    fontSize: 15,
    color: COLORS.muted,
    textAlign: 'center',
  },
});
