import React, {useCallback, useEffect, useRef, useState} from 'react';
import {LayoutChangeEvent, Pressable, StyleSheet, Text, View} from 'react-native';
import {Digest, Neighbour, Theme, engine} from '../native/engine';
import {leadLine} from '../domain/relations';
import {COLORS, SPACE} from './theme';

// The digest-level drill-down behind a theme node in the knowledge graph. The
// theme's passages ring a centre labelled with the theme; a faint spoke ties
// each to the centre (membership). Tapping a passage asks the engine for its
// related passages and highlights the links to the ones in view: solid for a
// connection the user confirmed, dashed for one the engine suggests. Links to
// passages outside this theme are summed in the caption rather than drawn, so
// the view stays legible. A deterministic static layout, kind to e-ink.
type Point = {x: number; y: number};

const MAX_NODES = 18;
const NODE = 66;
const CENTER = 86;
const MARGIN = 22;
const SPOKE = 1;
const LEAF = 20;

export default function ThemeDigestGraph({
  theme,
  onBack,
  onOpenTab,
}: {
  theme: Theme;
  onBack: () => void;
  onOpenTab: () => void;
}): React.JSX.Element {
  const members = theme.members.slice(0, MAX_NODES);
  const hiddenCount = theme.members.length - members.length;
  const [size, setSize] = useState<{w: number; h: number}>({w: 0, h: 0});
  const [selected, setSelected] = useState<string | null>(null);
  const [neighbours, setNeighbours] = useState<Neighbour[]>([]);
  const latest = useRef<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setSize(prev => (prev.w === width && prev.h === height ? prev : {w: width, h: height}));
  }, []);

  const onSelect = useCallback((digest: Digest) => {
    latest.current = digest.id;
    setSelected(digest.id);
    setNeighbours([]);
    engine.related(digest).then(result => {
      if (mounted.current && latest.current === digest.id) {
        setNeighbours(result);
      }
    });
  }, []);

  const memberIndexById = new Map(members.map((m, i) => [m.id, i]));
  const inTheme = neighbours.filter(n => memberIndexById.has(n.digest.id));
  const elsewhere = neighbours.length - inTheme.length;
  const selectedDigest = members.find(m => m.id === selected) ?? null;

  const ready = size.w > 0 && size.h > 0 && members.length > 0;
  const center: Point = {x: size.w / 2, y: size.h / 2};
  const radius = Math.min(size.w, size.h) / 2 - NODE / 2 - MARGIN;
  const points: Point[] = members.map((_, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / members.length;
    return {x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle)};
  });
  const selectedIndex = members.findIndex(m => m.id === selected);

  return (
    <View style={styles.panel} testID="superdigest-digestgraph">
      <View style={styles.bar}>
        <Pressable testID="superdigest-digestgraph-back" onPress={onBack} style={styles.barButton}>
          <Text style={styles.barButtonText}>‹ Themes</Text>
        </Pressable>
        <Text style={styles.barTitle} numberOfLines={1}>
          {theme.label || 'Theme'}
        </Text>
        <Pressable testID="superdigest-digestgraph-opentab" onPress={onOpenTab} style={styles.barButton}>
          <Text style={styles.barButtonText}>Open tab ›</Text>
        </Pressable>
      </View>
      <View style={styles.surface} testID="superdigest-digestgraph-surface" onLayout={onLayout}>
        {members.length === 0 ? <Text style={styles.hint}>No passages in this theme</Text> : null}
        {ready ? (
          <>
            {points.map((point, index) => (
              <Line key={`spoke-${index}`} from={center} to={point} color={COLORS.hair} thickness={SPOKE} />
            ))}
            {selectedIndex >= 0
              ? inTheme.map(n => (
                  <Line
                    key={`edge-${n.digest.id}`}
                    from={points[selectedIndex]}
                    to={points[memberIndexById.get(n.digest.id) as number]}
                    color={COLORS.ink}
                    thickness={n.approved ? 3 : 2}
                    dashed={!n.approved}
                  />
                ))
              : null}
            <View
              testID="superdigest-digestgraph-center"
              style={[
                styles.center,
                {left: center.x - CENTER / 2, top: center.y - CENTER / 2, width: CENTER, height: CENTER},
              ]}>
              <Text style={styles.centerLabel} numberOfLines={3}>
                {theme.label || 'Theme'}
              </Text>
            </View>
            {members.map((member, index) => {
              const on = member.id === selected;
              return (
                <Pressable
                  key={member.id}
                  testID={`superdigest-digestgraph-node-${index}`}
                  onPress={() => onSelect(member)}
                  style={[
                    styles.node,
                    on ? styles.nodeOn : null,
                    {
                      left: points[index].x - NODE / 2,
                      top: points[index].y - NODE / 2,
                      width: NODE,
                      height: NODE,
                      borderRadius: NODE / 2,
                    },
                  ]}>
                  <Text style={[styles.nodeLabel, on ? styles.nodeLabelOn : null]} numberOfLines={3}>
                    {leadLine(member.text || 'Passage', LEAF)}
                  </Text>
                </Pressable>
              );
            })}
          </>
        ) : null}
      </View>
      <View style={styles.caption}>
        {selectedDigest === null ? (
          <Text style={styles.captionText}>Tap a passage to trace its connections.</Text>
        ) : (
          <>
            <Text style={styles.captionText} numberOfLines={2}>
              {leadLine(selectedDigest.text || 'Passage', 90)}
            </Text>
            <Text style={styles.captionMeta}>
              {inTheme.length} in this theme
              {elsewhere > 0 ? ` · ${elsewhere} connected elsewhere` : ''}
            </Text>
          </>
        )}
        {hiddenCount > 0 ? (
          <Text style={styles.captionMeta}>Showing {members.length} of {theme.members.length} passages</Text>
        ) : null}
      </View>
    </View>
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
  barButton: {paddingVertical: SPACE.xs, paddingHorizontal: SPACE.xs},
  barButtonText: {fontSize: 14, fontWeight: '700', color: COLORS.ink},
  barTitle: {flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '700', color: COLORS.ink},
  dash: {height: 0, borderStyle: 'dashed'},
  surface: {flex: 1, position: 'relative', overflow: 'hidden'},
  hint: {margin: SPACE.lg, fontSize: 16, color: COLORS.muted},
  center: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: CENTER / 2,
    backgroundColor: COLORS.ink,
    padding: SPACE.xs,
  },
  centerLabel: {fontSize: 12, fontWeight: '700', color: COLORS.paper, textAlign: 'center'},
  node: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xs,
    borderWidth: 1,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.paper,
  },
  nodeOn: {backgroundColor: COLORS.ink},
  nodeLabel: {fontSize: 11, color: COLORS.ink, textAlign: 'center'},
  nodeLabelOn: {color: COLORS.paper},
  caption: {paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm, borderTopWidth: 1, borderTopColor: COLORS.hair},
  captionText: {fontSize: 14, color: COLORS.ink},
  captionMeta: {fontSize: 12, color: COLORS.muted, marginTop: 2},
});
