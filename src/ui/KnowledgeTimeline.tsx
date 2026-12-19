import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Theme} from '../native/engine';
import {COLORS, SPACE} from './theme';

// Charts how the user's interests evolve over real time. Each theme is a row on
// a shared time axis: a faint line spans its earliest to latest captured
// passage, and a solid dot marks each individual capture, so a burst of recent
// activity reads differently from a handful of captures spread thin, rather than
// one solid bar implying constant activity throughout. The axis carries date
// markers (years, or months for a shorter span) aligned to the dots. Rows are
// ordered by most recent activity, so what is active now rises to the top.
// Tapping a theme opens its tab. Pure presentation over the themes the engine
// returns.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type Tick = {ms: number; label: string};

// Date markers across [min, max], chosen so the axis stays readable: the
// smallest step (in months) that yields at most eight ticks. Steps under a year
// are labelled by month and year; a year or more, by year alone. Always returns
// at least one tick, even for a single-moment collection.
export function axisTicks(min: number, max: number): Tick[] {
  const start = new Date(min);
  const end = new Date(max);
  const startIdx = start.getFullYear() * 12 + start.getMonth();
  const endIdx = end.getFullYear() * 12 + end.getMonth();
  const spanMonths = Math.max(endIdx - startIdx, 0);
  const step = [1, 3, 6, 12, 24, 60, 120].find(i => spanMonths / i <= 7) ?? 240;
  const ticks: Tick[] = [];
  // max is never before min, so startIdx <= endIdx and this always runs once.
  for (let idx = startIdx; idx <= endIdx; idx += step) {
    const year = Math.floor(idx / 12);
    const month = idx - year * 12;
    ticks.push({
      ms: new Date(year, month, 1).getTime(),
      label: step >= 12 ? `${year}` : `${MONTHS[month]} ${year}`,
    });
  }
  return ticks;
}

type Span = {
  index: number;
  label: string;
  count: number;
  first: number;
  last: number;
  times: number[];
};

function percentOf(value: number, min: number, range: number): number {
  // Data points (captures, span ends) always fall within [min, max], but a tick
  // can sit at the start of min's month, just before min, so only the low end
  // needs clamping.
  return Math.max(0, ((value - min) / range) * 100);
}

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
      times,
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
  const ticks = axisTicks(min, max);

  return (
    <View style={styles.root}>
      <View style={styles.axis}>
        <View style={styles.axisSpacerLeft} />
        <View style={styles.axisTrack}>
          {ticks.map(tick => (
            <Text
              key={tick.ms}
              style={[styles.tickLabel, {left: `${percentOf(tick.ms, min, range)}%`}]}
              numberOfLines={1}>
              {tick.label}
            </Text>
          ))}
        </View>
        <View style={styles.axisSpacerRight} />
      </View>
      <ScrollView testID="superdigest-timeline">
        {ordered.map(span => (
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
                style={[
                  styles.lifeline,
                  {
                    left: `${percentOf(span.first, min, range)}%`,
                    width: `${percentOf(span.last, min, range) - percentOf(span.first, min, range)}%`,
                  },
                ]}
              />
              {span.times.map((time, i) => (
                <View
                  key={`${span.index}-${i}`}
                  testID={`superdigest-timeline-${span.index}-dot-${i}`}
                  style={[styles.dot, {left: `${percentOf(time, min, range)}%`}]}
                />
              ))}
            </View>
            <Text style={styles.rowCount}>{span.count}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const LABEL_WIDTH = '34%';
const COUNT_WIDTH = 28;
const DOT = 7;

const styles = StyleSheet.create({
  root: {flex: 1},
  axis: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACE.lg, paddingBottom: SPACE.sm},
  axisSpacerLeft: {width: LABEL_WIDTH},
  axisTrack: {flex: 1, height: 16, position: 'relative'},
  axisSpacerRight: {width: COUNT_WIDTH, marginLeft: SPACE.sm},
  tickLabel: {
    position: 'absolute',
    width: 52,
    marginLeft: -26,
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
  },
  rowLabel: {width: LABEL_WIDTH, fontSize: 15, color: COLORS.ink},
  track: {
    flex: 1,
    height: DOT + 6,
    justifyContent: 'center',
    position: 'relative',
  },
  lifeline: {
    position: 'absolute',
    height: 2,
    backgroundColor: COLORS.hair,
    borderRadius: 1,
  },
  dot: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    marginLeft: -DOT / 2,
    borderRadius: DOT / 2,
    backgroundColor: COLORS.ink,
  },
  rowCount: {
    width: COUNT_WIDTH,
    textAlign: 'right',
    fontSize: 13,
    color: COLORS.muted,
    marginLeft: SPACE.sm,
  },
  empty: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  emptyText: {fontSize: 17, color: COLORS.muted},
});
