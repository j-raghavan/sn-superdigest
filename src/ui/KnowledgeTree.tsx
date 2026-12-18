import React, {useCallback, useMemo, useState} from 'react';
import {LayoutChangeEvent, Pressable, StyleSheet, Text, View} from 'react-native';
import {Cluster, Digest, Neighbour, engine} from '../native/engine';
import {LayoutNode, Point, layoutTree} from '../domain/treeLayout';
import {COLORS, RADIUS, SPACE} from './theme';

// The knowledge map as a node-link tree that grows as you explore it. The root
// fans out to the themes; expanding a theme grows its digests; expanding a digest
// grows the digests most related to it, so the tree walks the real similarity
// graph. It lives in the bottom of the left pane and expands to full screen for
// room. The whole tree is scaled to fit the pane (no scrolling, so the root is
// always in view to collapse back from), the way sn-mindmap fits its map.
// e-ink friendly: no animation, it just redraws to fit each tap.
const MAX_DEPTH = 4;
const NODE_WIDTH = 150;
const NODE_HEIGHT = 54;
const EDGE = 2;
const VIEWPORT_PADDING = 12;

type NodeMeta =
  | {kind: 'root'; label: string}
  | {kind: 'theme'; label: string; themeIndex: number}
  | {kind: 'digest'; label: string; digest: Digest};

export default function KnowledgeTree({
  themes,
  fullScreen,
  onToggleFullScreen,
  onSelectTheme,
}: {
  themes: Cluster[];
  fullScreen: boolean;
  onToggleFullScreen: () => void;
  onSelectTheme: (index: number) => void;
}): React.JSX.Element {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [related, setRelated] = useState<Record<string, Neighbour[]>>({});
  const [viewport, setViewport] = useState<{w: number; h: number}>({w: 0, h: 0});

  const onSurfaceLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setViewport(prev =>
      prev.w === width && prev.h === height ? prev : {w: width, h: height},
    );
  }, []);

  const onReset = useCallback(() => setExpanded(new Set()), []);

  const toggle = useCallback((id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const onTheme = useCallback(
    (index: number, id: string) => {
      onSelectTheme(index);
      toggle(id);
    },
    [onSelectTheme, toggle],
  );

  const onDigest = useCallback(
    async (digest: Digest, id: string) => {
      // Expand straight away so the tap feels immediate; the related digests
      // fill in when they load (until then this branch has no children yet).
      toggle(id);
      if (related[digest.id] === undefined) {
        const found = await engine.related(digest);
        setRelated(prev => ({...prev, [digest.id]: found}));
      }
    },
    [related, toggle],
  );

  const {root, meta} = useMemo(
    () => buildTree(themes, expanded, related),
    [themes, expanded, related],
  );
  const {positions, width, height} = layoutTree(root);
  const edges = useMemo(() => collectEdges(root), [root]);

  // Scale the whole tree to fit the measured pane (never magnify past 1:1), so
  // it is always fully in view instead of overflowing and needing a scroll.
  const fitScale = useMemo(() => {
    if (viewport.w <= 0 || viewport.h <= 0) {
      return 1;
    }
    const innerW = Math.max(1, viewport.w - 2 * VIEWPORT_PADDING);
    const innerH = Math.max(1, viewport.h - 2 * VIEWPORT_PADDING);
    return Math.min(1, innerW / Math.max(1, width), innerH / Math.max(1, height));
  }, [viewport, width, height]);

  return (
    <View style={fullScreen ? styles.full : styles.panel} testID="superdigest-tree">
      <View style={styles.bar}>
        <Text style={styles.barTitle}>Knowledge map</Text>
        <View style={styles.barActions}>
          {expanded.size > 0 ? (
            <Pressable testID="superdigest-map-reset" onPress={onReset}>
              <Text style={styles.barAction}>Reset</Text>
            </Pressable>
          ) : null}
          <Pressable testID="superdigest-map-expand" onPress={onToggleFullScreen}>
            <Text style={styles.barAction}>{fullScreen ? 'Minimize' : 'Expand'}</Text>
          </Pressable>
        </View>
      </View>
      <View
        style={styles.surface}
        testID="superdigest-tree-surface"
        onLayout={onSurfaceLayout}>
        <View
          testID="superdigest-tree-canvas"
          style={[styles.canvas, {width, height, transform: [{scale: fitScale}]}]}>
          {edges.map(([from, to]) => (
            <Elbow key={`${from}>${to}`} from={positions[from]} to={positions[to]} />
          ))}
          {Object.keys(positions).map(id => (
            <Node
              key={id}
              id={id}
              point={positions[id]}
              meta={meta[id]}
              expanded={expanded.has(id)}
              onTheme={onTheme}
              onDigest={onDigest}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

function buildTree(
  themes: Cluster[],
  expanded: Set<string>,
  related: Record<string, Neighbour[]>,
): {root: LayoutNode; meta: Record<string, NodeMeta>} {
  const meta: Record<string, NodeMeta> = {root: {kind: 'root', label: 'All'}};

  const digestNode = (id: string, digest: Digest, depth: number): LayoutNode => {
    meta[id] = {kind: 'digest', label: digest.text, digest};
    const grow = expanded.has(id) && depth < MAX_DEPTH;
    const children = grow
      ? (related[digest.id] ?? []).map(neighbour =>
          digestNode(`${id}/d${neighbour.digest.id}`, neighbour.digest, depth + 1),
        )
      : [];
    return {id, children};
  };

  const root: LayoutNode = {
    id: 'root',
    children: themes.map((theme, index) => {
      const id = `t${index}`;
      meta[id] = {kind: 'theme', label: theme.label || 'Theme', themeIndex: index};
      const children = expanded.has(id)
        ? theme.members.map(member => digestNode(`${id}/d${member.id}`, member, 2))
        : [];
      return {id, children};
    }),
  };
  return {root, meta};
}

function collectEdges(root: LayoutNode): Array<[string, string]> {
  const edges: Array<[string, string]> = [];
  const walk = (node: LayoutNode) => {
    for (const child of node.children) {
      edges.push([node.id, child.id]);
      walk(child);
    }
  };
  walk(root);
  return edges;
}

function Node({
  id,
  point,
  meta,
  expanded,
  onTheme,
  onDigest,
}: {
  id: string;
  point: Point;
  meta: NodeMeta;
  expanded: boolean;
  onTheme: (index: number, id: string) => void;
  onDigest: (digest: Digest, id: string) => void;
}): React.JSX.Element {
  const base = [
    styles.node,
    {left: point.x - NODE_WIDTH / 2, top: point.y - NODE_HEIGHT / 2},
  ];
  if (meta.kind === 'root') {
    return (
      <View style={[...base, styles.rootNode]}>
        <Text style={styles.rootLabel}>SuperDigest</Text>
      </View>
    );
  }
  if (meta.kind === 'theme') {
    const {themeIndex} = meta;
    return (
      <Pressable
        testID={`superdigest-tree-${id}`}
        style={[...base, styles.themeNode, expanded ? styles.nodeOpen : null]}
        onPress={() => onTheme(themeIndex, id)}>
        <Text style={styles.themeLabel} numberOfLines={2}>
          {meta.label}
        </Text>
      </Pressable>
    );
  }
  const {digest} = meta;
  return (
    <Pressable
      testID={`superdigest-tree-${id}`}
      style={[...base, styles.digestNode, expanded ? styles.nodeOpen : null]}
      onPress={() => onDigest(digest, id)}>
      <Text style={styles.digestLabel} numberOfLines={2}>
        {meta.label}
      </Text>
    </Pressable>
  );
}

function Elbow({from, to}: {from: Point; to: Point}): React.JSX.Element {
  const midX = (from.x + to.x) / 2;
  return (
    <>
      <View
        style={[
          styles.edge,
          {left: from.x, top: from.y - EDGE / 2, width: midX - from.x, height: EDGE},
        ]}
      />
      <View
        style={[
          styles.edge,
          {
            left: midX - EDGE / 2,
            top: Math.min(from.y, to.y),
            width: EDGE,
            height: Math.abs(to.y - from.y),
          },
        ]}
      />
      <View
        style={[
          styles.edge,
          {left: midX, top: to.y - EDGE / 2, width: to.x - midX, height: EDGE},
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  panel: {flex: 1, borderTopWidth: 1, borderTopColor: COLORS.line},
  full: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.paper,
  },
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
  barActions: {flexDirection: 'row'},
  barAction: {fontSize: 16, color: COLORS.ink, fontWeight: '600', marginLeft: SPACE.md},
  surface: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  canvas: {position: 'relative'},
  edge: {position: 'absolute', backgroundColor: COLORS.ink},
  node: {
    position: 'absolute',
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.ink,
    borderRadius: RADIUS,
    backgroundColor: COLORS.paper,
  },
  rootNode: {backgroundColor: COLORS.ink},
  rootLabel: {fontSize: 14, fontWeight: '700', color: COLORS.paper},
  themeNode: {},
  themeLabel: {fontSize: 14, fontWeight: '700', color: COLORS.ink, textAlign: 'center'},
  digestNode: {borderColor: COLORS.hair},
  digestLabel: {fontSize: 12, color: COLORS.ink, textAlign: 'center'},
  nodeOpen: {backgroundColor: COLORS.fill},
});
