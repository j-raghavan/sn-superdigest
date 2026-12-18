import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Digest} from '../native/engine';
import {sourceLabel} from '../domain/relations';
import {COLORS, SPACE} from './theme';

// One digest in the binder page: its passage, then a footer with where it came
// from (document and page) and whether it carries a handwritten note, closed by
// a hairline rule. Tapping opens it.
export default function DigestCard({
  digest,
  onOpen,
}: {
  digest: Digest;
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={`superdigest-card-${digest.id}`}
      style={styles.card}
      onPress={() => onOpen(digest)}>
      <Text style={styles.text} numberOfLines={5}>
        {digest.text}
      </Text>
      <View style={styles.footer}>
        <Text style={styles.source} numberOfLines={1}>
          {sourceLabel(digest)}
        </Text>
        {digest.hasHandwriting ? (
          <Text style={styles.badge}>handwritten</Text>
        ) : null}
        <Text style={styles.more}>Read more ›</Text>
      </View>
      <View style={styles.rule} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {paddingTop: SPACE.md},
  text: {fontSize: 18, lineHeight: 26, color: COLORS.ink, fontFamily: 'serif'},
  footer: {
    marginTop: SPACE.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  source: {flex: 1, fontSize: 13, color: COLORS.muted},
  more: {marginLeft: SPACE.sm, fontSize: 13, color: COLORS.ink, fontWeight: '600'},
  badge: {
    marginLeft: SPACE.sm,
    fontSize: 12,
    color: COLORS.muted,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: 8,
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
  },
  rule: {height: 1, backgroundColor: COLORS.hair, marginTop: SPACE.md},
});
