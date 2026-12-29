import React, {useCallback, useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {CONNECTION_TYPES, Digest, Neighbour, engine} from '../native/engine';
import {groupRelated, relationReasons, sourceLabel} from '../domain/relations';
import {highlight, keywordTerms} from '../domain/highlight';
import {COLORS, RADIUS, SPACE} from './theme';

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

  const onSetType = useCallback(
    async (id: string, type: string) => {
      await engine.setLinkType(digest.id, id, type);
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
        onSetType={onSetType}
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
  onSetType,
}: {
  digest: Digest;
  loading: boolean;
  neighbours: Neighbour[];
  onJump: (digest: Digest) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onSetType: (id: string, type: string) => void;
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
      <View style={styles.listInner}>
        {groupRelated(digest, neighbours).map(section => (
          <View key={section.key}>
            <Text style={styles.sectionLabel}>{section.label}</Text>
            {section.neighbours.map(neighbour => (
              <NeighbourRow
                key={neighbour.digest.id}
                base={digest}
                neighbour={neighbour}
                onJump={onJump}
                onApprove={onApprove}
                onReject={onReject}
                onSetType={onSetType}
              />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function NeighbourRow({
  base,
  neighbour,
  onJump,
  onApprove,
  onReject,
  onSetType,
}: {
  base: Digest;
  neighbour: Neighbour;
  onJump: (digest: Digest) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onSetType: (id: string, type: string) => void;
}): React.JSX.Element {
  const reasons = relationReasons(base, neighbour);
  const id = neighbour.digest.id;
  // Bold the terms this neighbour shares with the tapped digest, inside its own
  // passage, so the reason the two are linked is visible in the text itself and
  // not only in the reason line below it.
  const shared = keywordTerms(neighbour.sharedTerms);
  return (
    <View style={styles.card}>
      <Text style={styles.cardText} numberOfLines={3}>
        {shared.length === 0
          ? neighbour.digest.text
          : highlight(neighbour.digest.text, shared).map((segment, index) => (
              <Text key={index} style={segment.match ? styles.shared : undefined}>
                {segment.text}
              </Text>
            ))}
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
            style={[styles.decision, styles.decisionPrimary]}
            onPress={() => onApprove(id)}>
            <Text style={styles.decisionPrimaryText}>Confirm link</Text>
          </Pressable>
        )}
        <Pressable
          testID={`superdigest-reject-${id}`}
          style={styles.decision}
          onPress={() => onReject(id)}>
          <Text style={styles.decisionText}>Dismiss</Text>
        </Pressable>
      </View>
      {neighbour.approved ? (
        <View style={styles.types} testID={`superdigest-types-${id}`}>
          {CONNECTION_TYPES.map(type => {
            const active = neighbour.connectionType === type;
            return (
              <Pressable
                key={type}
                testID={`superdigest-type-${id}-${type}`}
                style={active ? styles.typeOn : styles.typeOff}
                onPress={() => onSetType(id, type)}>
                <Text style={active ? styles.typeOnText : styles.typeOffText}>
                  {type}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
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
  title: {flex: 1, fontSize: 20, fontWeight: '700', color: COLORS.ink},
  action: {fontSize: 17, color: COLORS.ink, marginLeft: SPACE.lg},
  message: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  messageText: {fontSize: 17, color: COLORS.muted},
  list: {flex: 1},
  listInner: {paddingHorizontal: SPACE.lg, paddingTop: SPACE.lg, paddingBottom: SPACE.xl},
  sectionLabel: {
    marginTop: SPACE.sm,
    marginBottom: SPACE.sm,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    marginBottom: SPACE.md,
  },
  cardText: {fontSize: 19, lineHeight: 26, color: COLORS.ink},
  shared: {fontWeight: '700'},
  reason: {marginTop: SPACE.sm, fontSize: 15, color: COLORS.muted},
  jump: {marginTop: SPACE.sm, fontSize: 15, color: COLORS.ink, fontWeight: '600'},
  decisions: {flexDirection: 'row', marginTop: SPACE.md},
  decision: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    marginRight: SPACE.md,
  },
  decisionPrimary: {backgroundColor: COLORS.ink},
  decisionText: {fontSize: 15, color: COLORS.ink},
  decisionPrimaryText: {fontSize: 15, color: COLORS.paper, fontWeight: '600'},
  confirmed: {
    fontSize: 15,
    color: COLORS.muted,
    fontWeight: '600',
    marginRight: SPACE.lg,
    alignSelf: 'center',
  },
  types: {flexDirection: 'row', flexWrap: 'wrap', marginTop: SPACE.md},
  typeOn: {
    borderWidth: 1,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.ink,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs,
    marginRight: SPACE.sm,
    marginBottom: SPACE.sm,
  },
  typeOff: {
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs,
    marginRight: SPACE.sm,
    marginBottom: SPACE.sm,
  },
  typeOnText: {fontSize: 14, color: COLORS.paper, fontWeight: '600'},
  typeOffText: {fontSize: 14, color: COLORS.ink},
});
