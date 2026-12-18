import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Digest} from '../native/engine';
import {shortDate, sourceLabel} from '../domain/relations';
import {COLORS, RADIUS, SPACE} from './theme';

// One digest as a card: its passage, then a footer line with where it came
// from, when, and whether it carries a handwritten note. Tapping opens it.
export default function DigestCard({
  digest,
  onOpen,
}: {
  digest: Digest;
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  const date = shortDate(digest.createdAt);
  const meta = [sourceLabel(digest), date].filter(part => part !== '').join(' · ');
  return (
    <Pressable
      testID={`superdigest-card-${digest.id}`}
      style={styles.card}
      onPress={() => onOpen(digest)}>
      <Text style={styles.text} numberOfLines={3}>
        {digest.text}
      </Text>
      <View style={styles.footer}>
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
        {digest.hasHandwriting ? (
          <Text style={styles.badge}>handwritten</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
    backgroundColor: COLORS.paper,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    marginBottom: SPACE.md,
  },
  text: {fontSize: 20, lineHeight: 28, color: COLORS.ink},
  footer: {
    marginTop: SPACE.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  meta: {flex: 1, fontSize: 15, color: COLORS.muted},
  badge: {
    marginLeft: SPACE.sm,
    fontSize: 13,
    color: COLORS.muted,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
  },
});
