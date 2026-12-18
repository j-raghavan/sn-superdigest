import React, {useCallback, useState} from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {COLORS, RADIUS, SPACE} from './theme';

export type Tab = {key: string; label: string; count?: number};

const COMPACT_HEIGHT = 58;
const GAP = SPACE.xs;
const PAD = SPACE.xs;
const TIP_WIDTH = 16;

// The left edge of a ring binder: labelled divider flaps that point in toward
// the spine. Unselected flaps stay compact and tightly stacked; the selected one
// auto-expands to absorb the rest of the column, so the open section reads like a
// pulled-out divider and there is no dead space. "All", one flap per theme, Map.
export default function TabStrip({
  tabs,
  selectedKey,
  onSelect,
}: {
  tabs: Tab[];
  selectedKey: string;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  const [height, setHeight] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.height;
    setHeight(prev => (prev === measured ? prev : measured));
  }, []);

  const activeHeight = expandedHeight(height, tabs.length);

  return (
    <ScrollView
      style={styles.strip}
      testID="superdigest-tabs"
      onLayout={onLayout}
      contentContainerStyle={styles.content}>
      {tabs.map(tab => {
        const selected = tab.key === selectedKey;
        return (
          <TabButton
            key={tab.key}
            tab={tab}
            selected={selected}
            height={selected ? activeHeight : COMPACT_HEIGHT}
            onSelect={onSelect}
          />
        );
      })}
    </ScrollView>
  );
}

// The selected flap grows to fill whatever the compact flaps leave behind. Until
// the column is measured, every flap stays compact.
function expandedHeight(columnHeight: number, count: number): number {
  if (columnHeight <= 0) {
    return COMPACT_HEIGHT;
  }
  const spent = 2 * PAD + count * GAP + (count - 1) * COMPACT_HEIGHT;
  return Math.max(COMPACT_HEIGHT, columnHeight - spent);
}

function TabButton({
  tab,
  selected,
  height,
  onSelect,
}: {
  tab: Tab;
  selected: boolean;
  height: number;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  const fill = selected ? COLORS.ink : COLORS.fill;
  return (
    <Pressable
      testID={`superdigest-tab-${tab.key}`}
      onPress={() => onSelect(tab.key)}
      style={styles.tab}>
      <View style={[styles.tabBody, {backgroundColor: fill, height}]}>
        <Text
          style={[styles.label, selected ? styles.labelSelected : null]}
          numberOfLines={selected ? 2 : 1}>
          {tab.label}
        </Text>
        {tab.count !== undefined ? (
          <Text style={[styles.count, selected ? styles.labelSelected : null]}>{tab.count}</Text>
        ) : null}
      </View>
      <View
        style={[
          styles.tip,
          {borderLeftColor: fill, borderTopWidth: height / 2, borderBottomWidth: height / 2},
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {flex: 1, backgroundColor: COLORS.paper},
  content: {paddingVertical: PAD, paddingLeft: SPACE.sm},
  tab: {flexDirection: 'row', alignItems: 'center', marginBottom: GAP},
  tabBody: {
    width: 118,
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    borderTopLeftRadius: RADIUS,
    borderBottomLeftRadius: RADIUS,
  },
  tip: {
    width: 0,
    height: 0,
    borderLeftWidth: TIP_WIDTH,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  label: {fontSize: 16, color: COLORS.ink},
  labelSelected: {color: COLORS.paper, fontWeight: '700'},
  count: {marginTop: SPACE.xs, fontSize: 14, color: COLORS.muted},
});
