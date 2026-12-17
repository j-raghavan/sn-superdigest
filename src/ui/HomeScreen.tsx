import React, {useCallback, useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {Digest, engine} from '../native/engine';
import {groupByCategory} from '../domain/grouping';

// The first screen: browse every imported digest, grouped by source category,
// each keeping its provenance (document and page). Import pulls the newest
// Digest backup from the device's EXPORT folder. Search (#8) and the knowledge
// map build out from here (see docs/adr).
export default function HomeScreen(): React.JSX.Element {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [busy, setBusy] = useState(false);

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

  const groups = groupByCategory(digests);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>SuperDigest</Text>
        <View style={styles.actions}>
          <Pressable testID="superdigest-import" onPress={onImport} disabled={busy}>
            <Text style={styles.action}>{busy ? 'Importing...' : 'Import'}</Text>
          </Pressable>
          <Pressable testID="superdigest-close" onPress={close}>
            <Text style={styles.action}>Close</Text>
          </Pressable>
        </View>
      </View>

      {digests.length === 0 ? (
        <View style={styles.body}>
          <Text style={styles.empty}>No digests imported yet</Text>
          <Text style={styles.hint}>
            Import a Digest backup to browse, search and connect your digests.
          </Text>
        </View>
      ) : (
        <ScrollView testID="superdigest-list" style={styles.list}>
          {groups.map(group => (
            <View key={group.category} style={styles.group}>
              <Text style={styles.groupLabel}>
                {group.label} ({group.digests.length})
              </Text>
              {group.digests.map(digest => (
                <DigestRow key={digest.id} digest={digest} />
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function DigestRow({digest}: {digest: Digest}): React.JSX.Element {
  const {documentName, page} = digest.provenance;
  const source = page ? `${documentName} · p.${page}` : documentName;
  return (
    <View style={styles.row}>
      <Text style={styles.rowText} numberOfLines={3}>
        {digest.text}
      </Text>
      <Text style={styles.rowSource}>
        {source}
        {digest.hasHandwriting ? '  (handwritten)' : ''}
      </Text>
    </View>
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
