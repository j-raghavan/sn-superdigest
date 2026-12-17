import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Digest, Neighbour, engine} from '../native/engine';
import {relationReasons, sourceLabel} from '../domain/relations';

// Shows the digests most related to one the user tapped, each with a short
// reason it is related (shared terms, same source) and a jump back to its
// source. The engine ranks the neighbours; this only presents them.
export default function RelatedPanel({
  digest,
  onClose,
  onJump,
}: {
  digest: Digest;
  onClose: () => void;
  onJump: (digest: Digest) => void;
}): React.JSX.Element {
  const [neighbours, setNeighbours] = useState<Neighbour[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    engine.related(digest).then(found => {
      if (active) {
        setNeighbours(found);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [digest]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          Related to: {digest.text}
        </Text>
        <Pressable testID="superdigest-related-back" onPress={onClose}>
          <Text style={styles.action}>Back</Text>
        </Pressable>
      </View>
      <Body digest={digest} loading={loading} neighbours={neighbours} onJump={onJump} />
    </View>
  );
}

function Body({
  digest,
  loading,
  neighbours,
  onJump,
}: {
  digest: Digest;
  loading: boolean;
  neighbours: Neighbour[];
  onJump: (digest: Digest) => void;
}): React.JSX.Element {
  if (loading) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>Finding related digests...</Text>
      </View>
    );
  }
  if (neighbours.length === 0) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>No related digests</Text>
      </View>
    );
  }
  return (
    <ScrollView testID="superdigest-related-list" style={styles.list}>
      {neighbours.map(neighbour => (
        <NeighbourRow
          key={neighbour.digest.id}
          base={digest}
          neighbour={neighbour}
          onJump={onJump}
        />
      ))}
    </ScrollView>
  );
}

function NeighbourRow({
  base,
  neighbour,
  onJump,
}: {
  base: Digest;
  neighbour: Neighbour;
  onJump: (digest: Digest) => void;
}): React.JSX.Element {
  const reasons = relationReasons(base, neighbour);
  return (
    <View style={styles.row}>
      <Text style={styles.rowText} numberOfLines={3}>
        {neighbour.digest.text}
      </Text>
      {reasons.length > 0 ? (
        <Text style={styles.reason}>{reasons.join(' · ')}</Text>
      ) : null}
      <Pressable
        testID={`superdigest-jump-${neighbour.digest.id}`}
        onPress={() => onJump(neighbour.digest)}>
        <Text style={styles.jump}>Jump to {sourceLabel(neighbour.digest)}</Text>
      </Pressable>
    </View>
  );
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
  title: {flex: 1, fontSize: 16, fontWeight: '700', color: '#000000'},
  action: {fontSize: 16, color: '#000000', marginLeft: 24},
  message: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32},
  messageText: {fontSize: 16, color: '#555555'},
  list: {flex: 1},
  row: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#dddddd',
  },
  rowText: {fontSize: 16, color: '#000000'},
  reason: {marginTop: 4, fontSize: 12, color: '#555555'},
  jump: {marginTop: 6, fontSize: 13, color: '#000000', fontWeight: '600'},
});
