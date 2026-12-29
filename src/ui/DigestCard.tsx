import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Digest} from '../native/engine';
import {sourceLabel} from '../domain/relations';
import {highlight} from '../domain/highlight';
import {COLORS, SPACE} from './theme';

// One digest in the binder page: its passage, then a footer with where it came
// from (document and page) and whether it carries a handwritten note, closed by
// a hairline rule. Tapping opens it. When search terms are given, the words that
// matched are bolded in the passage.
//
// In selection mode (selectable) a tap toggles the card's place in a multi-select
// instead of opening it, long press is off, and a checkbox shows whether it is
// picked, so the same cards drive both reading and bulk actions.
function DigestCard({
  digest,
  onOpen,
  onLongPress,
  terms,
  selectable,
  selected,
  onToggleSelect,
}: {
  digest: Digest;
  onOpen: (digest: Digest) => void;
  onLongPress?: (digest: Digest) => void;
  terms: string[];
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (digest: Digest) => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={`superdigest-card-${digest.id}`}
      style={selected ? [styles.card, styles.cardSelected] : styles.card}
      onPress={() =>
        selectable && onToggleSelect ? onToggleSelect(digest) : onOpen(digest)
      }
      onLongPress={
        !selectable && onLongPress ? () => onLongPress(digest) : undefined
      }>
      <Text style={styles.text} numberOfLines={5}>
        {terms.length === 0
          ? digest.text
          : highlight(digest.text, terms).map((segment, index) => (
              <Text
                key={index}
                style={segment.match ? styles.match : undefined}>
                {segment.text}
              </Text>
            ))}
      </Text>
      <View style={styles.footer}>
        {selectable ? (
          <Text
            testID={`superdigest-card-${digest.id}-check`}
            style={styles.check}>
            {selected ? '☑' : '☐'}
          </Text>
        ) : null}
        <Text style={styles.source} numberOfLines={1}>
          {sourceLabel(digest)}
        </Text>
        {digest.hasHandwriting ? (
          <Text style={styles.badge}>handwritten</Text>
        ) : null}
        {selectable ? null : <Text style={styles.more}>Read more ›</Text>}
      </View>
      <View style={styles.rule} />
    </Pressable>
  );
}

// Memoized so that in a virtualized list the visible cards do not re-render
// when the page re-renders for an unrelated reason, only when their own props
// change. Browse views pass a shared empty terms array to keep props stable.
export default React.memo(DigestCard);

const styles = StyleSheet.create({
  card: {paddingTop: SPACE.md},
  cardSelected: {
    backgroundColor: COLORS.fill,
    borderRadius: 8,
    paddingHorizontal: SPACE.sm,
  },
  check: {fontSize: 16, color: COLORS.ink, marginRight: SPACE.sm},
  text: {fontSize: 18, lineHeight: 26, color: COLORS.ink, fontFamily: 'serif'},
  match: {fontWeight: '700', textDecorationLine: 'underline'},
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
