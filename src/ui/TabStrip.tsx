import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {COLORS, SPACE} from './theme';

export type Tab = {key: string; label: string; count?: number};

const TAB_WIDTH = 50;
const TAB_HEIGHT = 168;
const ROTOR_HEIGHT = 30;

// The left edge of a ring binder: slim curved divider tabs, one per section.
// Each is a vertical capsule with its label (and count) running bottom-to-top
// through the middle, like the printed tab on a plastic index divider. The
// selected tab is filled dark; the rest are light. The first and last tabs
// (All and Map) are pinned to the top and bottom; the themes between them
// scroll on their own, so the binder scales to a large collection.
export default function TabStrip({
  tabs,
  selectedKey,
  onSelect,
}: {
  tabs: Tab[];
  selectedKey: string;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  const first = tabs[0];
  const last = tabs.length > 1 ? tabs[tabs.length - 1] : undefined;
  const middle = tabs.slice(1, tabs.length > 1 ? -1 : undefined);

  const button = (tab: Tab) => (
    <TabButton
      key={tab.key}
      tab={tab}
      selected={tab.key === selectedKey}
      onSelect={onSelect}
    />
  );

  return (
    <View style={styles.strip} testID="superdigest-tabs">
      {first ? button(first) : null}
      <ScrollView
        style={styles.middle}
        contentContainerStyle={styles.middleContent}
        showsVerticalScrollIndicator={false}>
        {middle.map(button)}
      </ScrollView>
      {last ? button(last) : null}
    </View>
  );
}

function TabButton({
  tab,
  selected,
  onSelect,
}: {
  tab: Tab;
  selected: boolean;
  onSelect: (key: string) => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={`superdigest-tab-${tab.key}`}
      onPress={() => onSelect(tab.key)}
      style={[styles.tab, selected ? styles.tabSelected : styles.tabIdle]}>
      <View style={styles.rotor}>
        <Text style={[styles.label, selected ? styles.labelSelected : null]} numberOfLines={1}>
          {tab.label}
        </Text>
        {tab.count !== undefined ? (
          <Text style={[styles.count, selected ? styles.labelSelected : null]}>{tab.count}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    flex: 1,
    backgroundColor: COLORS.paper,
    alignItems: 'flex-start',
    paddingVertical: SPACE.md,
  },
  middle: {alignSelf: 'stretch', flexGrow: 1, flexShrink: 1},
  middleContent: {
    flexGrow: 1,
    alignItems: 'flex-start',
    justifyContent: 'space-evenly',
    paddingVertical: SPACE.sm,
  },
  // Flat against the binder's left edge, rounded on the side that faces the
  // spine, so each reads as a divider attached to the binder rather than a
  // floating pill.
  tab: {
    width: TAB_WIDTH,
    height: TAB_HEIGHT,
    borderTopRightRadius: TAB_WIDTH / 2,
    borderBottomRightRadius: TAB_WIDTH / 2,
  },
  tabIdle: {backgroundColor: COLORS.fill, borderWidth: 1, borderColor: COLORS.edge},
  tabSelected: {backgroundColor: COLORS.ink},
  // The label is laid out horizontally at full length, then rotated a
  // quarter-turn and centred, so it reads up the middle of the capsule without
  // the capsule's narrow width clipping it.
  rotor: {
    position: 'absolute',
    left: (TAB_WIDTH - TAB_HEIGHT) / 2,
    top: (TAB_HEIGHT - ROTOR_HEIGHT) / 2,
    width: TAB_HEIGHT,
    height: ROTOR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{rotate: '-90deg'}],
  },
  label: {fontSize: 18, fontWeight: '600', color: COLORS.ink, letterSpacing: 0.5},
  labelSelected: {color: COLORS.paper, fontWeight: '700'},
  count: {marginLeft: SPACE.sm, fontSize: 16, color: COLORS.ink},
});
