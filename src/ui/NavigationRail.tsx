import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text} from 'react-native';
import {COLORS, RAIL_WIDTH, SPACE} from './theme';

export type RailItem = {key: string; label: string; count: number};

// The left navigation rail. Unlike the Digest app's manual folders, its entries
// are the themes SuperDigest discovered, so the user navigates by meaning they
// never had to file. "All" sits at the top; the themes follow.
export default function NavigationRail({
  allItem,
  themes,
  selectedKey,
  onSelect,
}: {
  allItem: RailItem;
  themes: RailItem[];
  selectedKey: string;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  return (
    <ScrollView
      style={styles.rail}
      testID="superdigest-rail"
      contentContainerStyle={styles.content}>
      <Item item={allItem} selectedKey={selectedKey} onSelect={onSelect} />
      {themes.length > 0 ? (
        <Text style={styles.section}>Themes</Text>
      ) : null}
      {themes.map(theme => (
        <Item
          key={theme.key}
          item={theme}
          selectedKey={selectedKey}
          onSelect={onSelect}
        />
      ))}
    </ScrollView>
  );
}

function Item({
  item,
  selectedKey,
  onSelect,
}: {
  item: RailItem;
  selectedKey: string;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  const selected = item.key === selectedKey;
  return (
    <Pressable
      testID={`superdigest-nav-${item.key}`}
      onPress={() => onSelect(item.key)}
      style={[styles.item, selected ? styles.itemSelected : null]}>
      <Text
        style={[styles.label, selected ? styles.labelSelected : null]}
        numberOfLines={2}>
        {item.label}
      </Text>
      <Text style={[styles.count, selected ? styles.labelSelected : null]}>
        {item.count}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: RAIL_WIDTH,
    borderRightWidth: 1,
    borderRightColor: COLORS.line,
    backgroundColor: COLORS.paper,
  },
  content: {paddingVertical: SPACE.md},
  section: {
    marginTop: SPACE.lg,
    marginBottom: SPACE.xs,
    paddingHorizontal: SPACE.lg,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.lg,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.paper,
  },
  itemSelected: {
    backgroundColor: COLORS.fill,
    borderLeftColor: COLORS.ink,
  },
  label: {flex: 1, fontSize: 18, color: COLORS.ink},
  labelSelected: {fontWeight: '700'},
  count: {marginLeft: SPACE.md, fontSize: 16, color: COLORS.muted},
});
