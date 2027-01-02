import React, {useCallback, useEffect, useState} from 'react';
import {LayoutChangeEvent, Pressable, StyleSheet, Text, View} from 'react-native';
import {Theme, ThemeGraph, ThemeGraphLink, engine} from '../native/engine';
import {leadLine} from '../domain/relations';
import {COLORS, SPACE} from './theme';
import ThemeDigestGraph from './ThemeDigestGraph';

// The knowledge graph (the review's "Collection at the centre" mode): the whole
// collection sits in the middle, the themes ring it with a solid spoke each
// (membership), and cross-theme connections are drawn between themes, dashed for
// a suggested link and solid for one the user confirmed. A filter narrows the
// drawn links to just the confirmed or just the suggested. Tapping a theme
// drills into its passages (ThemeDigestGraph). A deterministic static layout, no
// physics or animation, so it is kind to e-ink. It reads the graph from the
// native engine, which computes the cross-theme links.
type Point = {x: number; y: number};
type Filter = 'all' | 'confirmed' | 'suggested';

const MIN_NODE = 60;
const MAX_NODE = 104;
const COLLECTION = 96;
const SPOKE = 1.5;
const MARGIN = 20;
const LEAF = 22;

const FILTERS: {key: Filter; label: string}[] = [
  {key: 'all', label: 'All'},
  {key: 'confirmed', label: 'Confirmed'},
  {key: 'suggested', label: 'Suggested'},
];

const EMPTY_HINT: Record<Filter, string> = {
  all: 'No cross-theme connections yet. Confirm suggested links from a passage to see them here.',
  confirmed: 'No confirmed connections yet. Confirm a suggested link to pin it here.',
  suggested: 'No suggested connections right now.',
};
// Shown instead when connections exist but reach a theme the limit leaves out.
const HIDDEN_HINT =
  'No connections between the themes shown. Show more themes to see the rest.';

function keep(link: ThemeGraphLink, filter: Filter): boolean {
  if (filter === 'confirmed') {
    return link.confirmed;
  }
  if (filter === 'suggested') {
    return !link.confirmed;
  }
  return true;
}

export default function KnowledgeGraph({
  themes,
  limit = Infinity,
  header,
  onOpenTheme,
}: {
  themes: Theme[];
  // How many of the graph's themes to draw, first ones first. All when omitted.
  limit?: number;
  // Drawn above the overview only, so it is out of the way in a drill-down.
  header?: React.ReactNode;
  onOpenTheme: (index: number) => void;
}): React.JSX.Element {
  const [graph, setGraph] = useState<ThemeGraph | null>(null);
  const [size, setSize] = useState<{w: number; h: number}>({w: 0, h: 0});
  const [filter, setFilter] = useState<Filter>('all');
  const [drill, setDrill] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    engine.themeGraph().then(result => {
      if (active) {
        setGraph(result);
      }
    });
    return () => {
      active = false;
    };
    // Fetched again when the themes change, so a refresh while the graph is open
    // draws the same themes the slider counts.
  }, [themes]);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setSize(prev =>
      prev.w === width && prev.h === height ? prev : {w: width, h: height},
    );
  }, []);

  const drillTheme = drill === null ? undefined : themes[drill];
  if (drill !== null && drillTheme !== undefined) {
    return (
      <ThemeDigestGraph
        theme={drillTheme}
        onBack={() => setDrill(null)}
        onOpenTab={() => onOpenTheme(drill)}
      />
    );
  }

  const nodes = graph === null ? [] : graph.themes.slice(0, limit);
  const matching = graph === null ? [] : graph.links.filter(link => keep(link, filter));
  // A link is drawn only when both of its themes are.
  const links = matching.filter(link => link.a < nodes.length && link.b < nodes.length);
  const ready = graph !== null && graph.themes.length > 0 && size.w > 0 && size.h > 0;
  const showEmptyHint = ready && links.length === 0;
  return (
    <View style={styles.panel} testID="superdigest-graph">
      {header}
      <View style={styles.bar}>
        <Text style={styles.barTitle}>Knowledge graph</Text>
        <View style={styles.filter}>
          {FILTERS.map(({key, label}) => (
            <Pressable
              key={key}
              testID={`superdigest-graph-filter-${key}`}
              onPress={() => setFilter(key)}
              style={[styles.filterItem, filter === key ? styles.filterItemOn : null]}>
              <Text style={filter === key ? styles.filterTextOn : styles.filterText}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.surface} testID="superdigest-graph-surface" onLayout={onLayout}>
        {graph !== null && graph.themes.length === 0 ? (
          <Text style={styles.hint}>No themes yet</Text>
        ) : null}
        {graph === null ? <Text style={styles.hint}>Building the graph</Text> : null}
        {ready ? (
          <GraphBody themes={nodes} links={links} size={size} onDrill={setDrill} />
        ) : null}
        {showEmptyHint ? (
          <Text style={styles.emptyHint} testID="superdigest-graph-empty">
            {matching.length > 0 ? HIDDEN_HINT : EMPTY_HINT[filter]}
          </Text>
        ) : null}
      </View>
      <Text style={styles.legend}>
        Tap a theme to open its passages. Spokes show which theme an idea belongs
        to; lines between themes show cross-theme connections, dashed suggested
        and solid confirmed.
      </Text>
    </View>
  );
}

function GraphBody({
  themes,
  links,
  size,
  onDrill,
}: {
  themes: ThemeGraph['themes'];
  links: ThemeGraphLink[];
  size: {w: number; h: number};
  onDrill: (index: number) => void;
}): React.JSX.Element {
  const center: Point = {x: size.w / 2, y: size.h / 2};
  const count = themes.length;
  const radius = Math.min(size.w, size.h) / 2 - MAX_NODE / 2 - MARGIN;
  // At least 1: a limit can leave only the user's own themes, all still empty.
  const largest = Math.max(1, ...themes.map(theme => theme.size));
  const points: Point[] = themes.map((_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return {x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle)};
  });
  const diameter = (themeSize: number): number =>
    MIN_NODE + (MAX_NODE - MIN_NODE) * Math.sqrt(themeSize / largest);

  return (
    <>
      {points.map((point, index) => (
        <Line key={`spoke-${index}`} from={center} to={point} color={COLORS.hair} thickness={SPOKE} />
      ))}
      {links.map((link, index) => (
        <Line
          key={`link-${index}`}
          from={points[link.a]}
          to={points[link.b]}
          color={COLORS.ink}
          thickness={link.confirmed ? 3 : 2}
          dashed={!link.confirmed}
        />
      ))}
      <View
        testID="superdigest-graph-collection"
        style={[
          styles.collection,
          {left: center.x - COLLECTION / 2, top: center.y - COLLECTION / 2, width: COLLECTION, height: COLLECTION},
        ]}>
        <Text style={styles.collectionLabel}>Collection</Text>
      </View>
      {themes.map((theme, index) => {
        const node = diameter(theme.size);
        return (
          <Pressable
            key={`theme-${index}`}
            testID={`superdigest-graph-theme-${index}`}
            onPress={() => onDrill(index)}
            style={[
              styles.themeNode,
              {
                left: points[index].x - node / 2,
                top: points[index].y - node / 2,
                width: node,
                height: node,
                borderRadius: node / 2,
              },
            ]}>
            <Text style={styles.themeLabel} numberOfLines={2} ellipsizeMode="tail">
              {leadLine(theme.label || 'Theme', LEAF)}
            </Text>
            <Text style={styles.themeCount}>{theme.size}</Text>
          </Pressable>
        );
      })}
    </>
  );
}

function Line({
  from,
  to,
  color,
  thickness,
  dashed,
}: {
  from: Point;
  to: Point;
  color: string;
  thickness: number;
  dashed?: boolean;
}): React.JSX.Element {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const cx = (from.x + to.x) / 2;
  const cy = (from.y + to.y) / 2;
  const base = {
    position: 'absolute' as const,
    left: cx - length / 2,
    top: cy - thickness / 2,
    width: length,
    transform: [{rotate: `${angle}deg`}],
  };
  if (dashed) {
    return <View style={[base, styles.dash, {borderTopWidth: thickness, borderColor: color}]} />;
  }
  return <View style={[base, {height: thickness, backgroundColor: color}]} />;
}

const styles = StyleSheet.create({
  panel: {flex: 1, backgroundColor: COLORS.paper},
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  barTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  filter: {flexDirection: 'row', borderWidth: 1, borderColor: COLORS.hair, borderRadius: 8, overflow: 'hidden'},
  filterItem: {paddingHorizontal: SPACE.sm, paddingVertical: SPACE.xs},
  filterItemOn: {backgroundColor: COLORS.ink},
  filterText: {fontSize: 13, color: COLORS.ink},
  filterTextOn: {fontSize: 13, color: COLORS.paper, fontWeight: '700'},
  dash: {height: 0, borderStyle: 'dashed'},
  surface: {flex: 1, position: 'relative', overflow: 'hidden'},
  hint: {margin: SPACE.lg, fontSize: 16, color: COLORS.muted},
  emptyHint: {
    position: 'absolute',
    left: SPACE.lg,
    right: SPACE.lg,
    bottom: SPACE.lg,
    textAlign: 'center',
    fontSize: 13,
    color: COLORS.muted,
  },
  collection: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: COLLECTION / 2,
    backgroundColor: COLORS.ink,
  },
  collectionLabel: {fontSize: 13, fontWeight: '700', color: COLORS.paper, textAlign: 'center'},
  themeNode: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.paper,
  },
  themeLabel: {fontSize: 13, fontWeight: '700', color: COLORS.ink, textAlign: 'center'},
  themeCount: {fontSize: 12, color: COLORS.muted, marginTop: 2},
  legend: {paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm, fontSize: 12, color: COLORS.muted},
});
