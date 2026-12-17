import React, {useCallback, useEffect, useState} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {Digest, SearchResult, engine} from '../native/engine';
import {groupByCategory} from '../domain/grouping';
import {sourceLabel} from '../domain/relations';
import RelatedPanel from './RelatedPanel';

// The first screen: browse every imported digest grouped by source category, or
// search across them, each row keeping its provenance (document and page).
// Import pulls the newest Digest backup from the device's EXPORT folder. The
// knowledge map builds out from here (see docs/adr).
export default function HomeScreen(): React.JSX.Element {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState<Digest | null>(null);

  const load = useCallback(async () => {
    setDigests(await engine.all());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onImport = useCallback(async () => {
    setBusy(true);
    try {
      await engine.importBackup();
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

  if (selected) {
    return (
      <RelatedPanel
        digest={selected}
        onClose={() => setSelected(null)}
        onJump={setSelected}
      />
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>SuperDigest</Text>
        <View style={styles.actions}>
          <Pressable
            testID="superdigest-import"
            onPress={onImport}
            disabled={busy}>
            <Text style={styles.action}>{busy ? 'Importing...' : 'Import'}</Text>
          </Pressable>
          <Pressable testID="superdigest-close" onPress={close}>
            <Text style={styles.action}>Close</Text>
          </Pressable>
        </View>
      </View>

      <TextInput
        testID="superdigest-search"
        style={styles.search}
        placeholder="Search digests"
        value={query}
        onChangeText={onSearch}
      />

      <Body
        digests={digests}
        query={query}
        results={results}
        onSelect={setSelected}
      />
    </View>
  );
}

function Body({
  digests,
  query,
  results,
  onSelect,
}: {
  digests: Digest[];
  query: string;
  results: SearchResult[];
  onSelect: (digest: Digest) => void;
}): React.JSX.Element {
  if (query.trim() !== '') {
    if (results.length === 0) {
      return (
        <View style={styles.body}>
          <Text style={styles.empty}>No matches</Text>
        </View>
      );
    }
    return (
      <ScrollView testID="superdigest-results" style={styles.list}>
        {results.map(result => (
          <DigestRow
            key={result.digest.id}
            digest={result.digest}
            onSelect={onSelect}
          />
        ))}
      </ScrollView>
    );
  }

  if (digests.length === 0) {
    return (
      <View style={styles.body}>
        <Text style={styles.empty}>No digests imported yet</Text>
        <Text style={styles.hint}>
          Import a Digest backup to browse, search and connect your digests.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView testID="superdigest-list" style={styles.list}>
      {groupByCategory(digests).map(group => (
        <View key={group.category} style={styles.group}>
          <Text style={styles.groupLabel}>
            {group.label} ({group.digests.length})
          </Text>
          {group.digests.map(digest => (
            <DigestRow key={digest.id} digest={digest} onSelect={onSelect} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function DigestRow({
  digest,
  onSelect,
}: {
  digest: Digest;
  onSelect: (digest: Digest) => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={`superdigest-row-${digest.id}`}
      style={styles.row}
      onPress={() => onSelect(digest)}>
      <Text style={styles.rowText} numberOfLines={3}>
        {digest.text}
      </Text>
      <Text style={styles.rowSource}>
        {sourceLabel(digest)}
        {digest.hasHandwriting ? '  (handwritten)' : ''}
      </Text>
    </Pressable>
  );
}

function close(): void {
  PluginManager.closePluginView();
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#ffffff'},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#000000',
  },
  title: {fontSize: 22, fontWeight: '700', color: '#000000'},
  actions: {flexDirection: 'row'},
  action: {fontSize: 16, color: '#000000', marginLeft: 24},
  search: {
    marginHorizontal: 24,
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#000000',
    fontSize: 16,
    color: '#000000',
  },
  body: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32},
  empty: {fontSize: 18, fontWeight: '600', color: '#000000'},
  hint: {marginTop: 8, fontSize: 14, color: '#555555', textAlign: 'center'},
  list: {flex: 1},
  group: {paddingHorizontal: 24, paddingTop: 16},
  groupLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#000000',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: '#dddddd',
    paddingVertical: 12,
  },
  rowText: {fontSize: 16, color: '#000000'},
  rowSource: {marginTop: 4, fontSize: 12, color: '#555555'},
});
