import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text} from 'react-native';
import {COLORS, SPACE} from './theme';

export type Tab = {key: string; label: string; count?: number};

// A vertical tab strip down the right edge, like the tabs on a binder. Each tab
// opens to the whole screen: "All", one tab per theme SuperDigest discovered,
// and the knowledge Map. The selected tab is marked with a filled background and
// a bar on its inner edge.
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
  return (
    <Pressable
      testID={`superdigest-tab-${tab.key}`}
      onPress={() => onSelect(tab.key)}
      style={[styles.tab, selected ? styles.tabSelected : null]}>
      <Text style={[styles.label, selected ? styles.labelSelected : null]} numberOfLines={2}>
        {tab.label}
      </Text>
      {tab.count !== undefined ? (
        <Text style={[styles.count, selected ? styles.labelSelected : null]}>{tab.count}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {width: 128, borderRightWidth: 1, borderRightColor: COLORS.line, backgroundColor: COLORS.paper},
  content: {paddingVertical: SPACE.sm},
  tab: {
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.md,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.paper,
  },
  tabSelected: {backgroundColor: COLORS.fill, borderLeftColor: COLORS.ink},
  label: {fontSize: 16, color: COLORS.ink},
  labelSelected: {fontWeight: '700'},
  count: {marginTop: SPACE.xs, fontSize: 14, color: COLORS.muted},
});
