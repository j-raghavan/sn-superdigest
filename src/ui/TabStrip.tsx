import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {COLORS, RADIUS, SPACE} from './theme';

export type Tab = {key: string; label: string; count?: number};

const TAB_HEIGHT = 72;
const TIP_WIDTH = 16;

// The left edge of a ring binder: one labelled divider tab per section, each
// shaped like a flap that points in toward the spine. The selected tab is filled
// dark; the rest are light. "All", one tab per discovered theme, and the Map.
export default function TabStrip({
  tabs,
  selectedKey,
  onSelect,
}: {
  tabs: Tab[];
  selectedKey: string;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  return (
    <ScrollView
      style={styles.strip}
      testID="superdigest-tabs"
      contentContainerStyle={styles.content}>
      {tabs.map(tab => (
        <TabButton key={tab.key} tab={tab} selectedKey={selectedKey} onSelect={onSelect} />
      ))}
    </ScrollView>
  );
}

function TabButton({
  tab,
  selectedKey,
  onSelect,
}: {
  tab: Tab;
  selectedKey: string;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  const selected = tab.key === selectedKey;
  const fill = selected ? COLORS.ink : COLORS.fill;
  return (
    <Pressable
      testID={`superdigest-tab-${tab.key}`}
      onPress={() => onSelect(tab.key)}
      style={styles.tab}>
      <View style={[styles.tabBody, {backgroundColor: fill}]}>
        <Text style={[styles.label, selected ? styles.labelSelected : null]} numberOfLines={1}>
          {tab.label}
        </Text>
        {tab.count !== undefined ? (
          <Text style={[styles.count, selected ? styles.labelSelected : null]}>{tab.count}</Text>
        ) : null}
      </View>
      <View style={[styles.tip, {borderLeftColor: fill}]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {width: 150, backgroundColor: COLORS.paper},
  content: {paddingVertical: SPACE.md, paddingLeft: SPACE.sm},
  tab: {flexDirection: 'row', alignItems: 'center', marginBottom: SPACE.sm},
  tabBody: {
    width: 118,
    height: TAB_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    borderTopLeftRadius: RADIUS,
    borderBottomLeftRadius: RADIUS,
  },
  tip: {
    width: 0,
    height: 0,
    borderTopWidth: TAB_HEIGHT / 2,
    borderBottomWidth: TAB_HEIGHT / 2,
    borderLeftWidth: TIP_WIDTH,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  label: {fontSize: 16, color: COLORS.ink},
  labelSelected: {color: COLORS.paper, fontWeight: '700'},
  count: {marginTop: SPACE.xs, fontSize: 14, color: COLORS.muted},
});
