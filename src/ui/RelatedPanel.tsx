import React, {useCallback, useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Digest, Neighbour, engine} from '../native/engine';
import {relationReasons, sourceLabel} from '../domain/relations';

// Shows the digests most related to one the user tapped, each with a short
// reason it is related (shared terms, same source) and a jump back to its
// source. The user can confirm or dismiss each suggested link; the engine
// keeps confirmed links and drops dismissed ones from future suggestions.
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

  const refresh = useCallback(async () => {
    setNeighbours(await engine.related(digest));
  }, [digest]);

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

  const onApprove = useCallback(
    async (id: string) => {
      await engine.approveLink(digest.id, id);
      await refresh();
    },
    [digest, refresh],
  );

  const onReject = useCallback(
    async (id: string) => {
      await engine.rejectLink(digest.id, id);
      await refresh();
    },
    [digest, refresh],
  );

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
      <Body
        digest={digest}
        loading={loading}
        neighbours={neighbours}
        onJump={onJump}
        onApprove={onApprove}
        onReject={onReject}
      />
    </View>
  );
}

function Body({
  digest,
  loading,
  neighbours,
  onJump,
  onApprove,
  onReject,
}: {
  digest: Digest;
  loading: boolean;
  neighbours: Neighbour[];
  onJump: (digest: Digest) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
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
          onApprove={onApprove}
          onReject={onReject}
        />
      ))}
    </ScrollView>
  );
}

function NeighbourRow({
  base,
  neighbour,
  onJump,
  onApprove,
  onReject,
}: {
  base: Digest;
  neighbour: Neighbour;
  onJump: (digest: Digest) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}): React.JSX.Element {
  const reasons = relationReasons(base, neighbour);
  const id = neighbour.digest.id;
  return (
    <View style={styles.row}>
      <Text style={styles.rowText} numberOfLines={3}>
        {neighbour.digest.text}
      </Text>
      {reasons.length > 0 ? (
        <Text style={styles.reason}>{reasons.join(' · ')}</Text>
      ) : null}
      <Pressable
        testID={`superdigest-jump-${id}`}
        onPress={() => onJump(neighbour.digest)}>
        <Text style={styles.jump}>Jump to {sourceLabel(neighbour.digest)}</Text>
      </Pressable>
      <View style={styles.decisions}>
        {neighbour.approved ? (
          <Text style={styles.confirmed}>Confirmed</Text>
        ) : (
          <Pressable
            testID={`superdigest-approve-${id}`}
            onPress={() => onApprove(id)}>
            <Text style={styles.decision}>Confirm link</Text>
          </Pressable>
        )}
        <Pressable
          testID={`superdigest-reject-${id}`}
          onPress={() => onReject(id)}>
          <Text style={styles.decision}>Dismiss</Text>
        </Pressable>
      </View>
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
  decisions: {flexDirection: 'row', marginTop: 8},
  decision: {fontSize: 13, color: '#000000', marginRight: 24},
  confirmed: {fontSize: 13, color: '#555555', marginRight: 24, fontWeight: '600'},
});
