import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Theme} from '../native/engine';
import {COLORS, RADIUS, SPACE} from './theme';

// Charts how the user's interests evolve: one bar per theme spanning its
// earliest to latest captured passage, laid on a shared time axis and ordered by
// most recent activity, so themes that are active now rise to the top. Tapping a
// theme opens its tab. Pure presentation over the themes the engine returns.
function yearOf(ms: number): number {
  return new Date(ms).getFullYear();
}

type Span = {
  index: number;
  label: string;
  count: number;
  first: number;
  last: number;
};

export default function KnowledgeTimeline({
  themes,
  onOpenTheme,
}: {
  themes: Theme[];
  onOpenTheme: (index: number) => void;
}): React.JSX.Element {
  const spans: Span[] = [];
  themes.forEach((theme, index) => {
    if (theme.members.length === 0) {
      return;
    }
    const times = theme.members.map(member => member.createdAt);
    spans.push({
      index,
      label: (theme.label || 'Theme').split(' · ')[0],
      count: theme.members.length,
      first: Math.min(...times),
      last: Math.max(...times),
    });
  });

  if (spans.length === 0) {
    return (
      <View style={styles.empty} testID="superdigest-timeline-empty">
        <Text style={styles.emptyText}>No themes to chart yet</Text>
      </View>
    );
  }

  const min = Math.min(...spans.map(s => s.first));
  const max = Math.max(...spans.map(s => s.last));
  const range = max - min || 1;
  const ordered = [...spans].sort((a, b) => b.last - a.last);

  return (
    <View style={styles.root}>
      <View style={styles.axis}>
        <Text style={styles.axisText}>{yearOf(min)}</Text>
        <Text style={styles.axisText}>{yearOf(max)}</Text>
      </View>
      <ScrollView testID="superdigest-timeline">
        {ordered.map(span => {
          const left = ((span.first - min) / range) * 100;
          const width = Math.max(((span.last - span.first) / range) * 100, 2);
          return (
            <Pressable
              key={span.index}
              testID={`superdigest-timeline-${span.index}`}
              style={styles.row}
              onPress={() => onOpenTheme(span.index)}>
              <Text style={styles.rowLabel} numberOfLines={1}>
                {span.label}
              </Text>
              <View style={styles.track}>
                <View
                  style={[styles.bar, {left: `${left}%`, width: `${width}%`}]}
                />
              </View>
              <Text style={styles.rowCount}>{span.count}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.sm,
  },
  axisText: {fontSize: 13, color: COLORS.muted, fontWeight: '600'},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
  },
  rowLabel: {width: '34%', fontSize: 15, color: COLORS.ink},
  track: {
    flex: 1,
    height: 12,
    borderRadius: RADIUS,
    backgroundColor: COLORS.fill,
    overflow: 'hidden',
  },
  bar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: COLORS.ink,
    borderRadius: RADIUS,
  },
  rowCount: {
    width: 28,
    textAlign: 'right',
    fontSize: 13,
    color: COLORS.muted,
    marginLeft: SPACE.sm,
  },
  empty: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  emptyText: {fontSize: 17, color: COLORS.muted},
});
