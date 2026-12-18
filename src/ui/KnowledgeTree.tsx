import React, {useCallback, useMemo, useState} from 'react';
import {LayoutChangeEvent, Pressable, StyleSheet, Text, View} from 'react-native';
import {Cluster, Digest, Neighbour, engine} from '../native/engine';
import {Point, SizedNode, layoutTree} from '../domain/treeLayout';
import {COLORS, RADIUS, SPACE} from './theme';

// The knowledge map as a focus+context (fisheye) node-link tree. You tap to
// explore: the node you focus and its children (the frontier you are reading)
// render large; the levels above shrink, fade and shorten into a trail, so the
// branching shape is kept but the lowest level is what you can actually read.
// The view auto-zooms onto that frontier. Tapping a shrunken ancestor re-focuses
// there, which is how you navigate back out. e-ink friendly: no animation.
const MAX_DEPTH = 4;
const RELATED = 6;
const VIEWPORT_PADDING = 12;
const EDGE = 2;
const ROOT = 'root';
// Let a small region (like the four-theme overview) grow to fill the pane
// instead of sitting tiny in the middle, but never magnify so far that the
// e-ink text looks bloated.
const MAX_ZOOM = 1.6;
// Leaf labels are a short lead, not the whole passage, so a node reads at a glance.
const LEAF_LEAD = 56;

type Kind = 'root' | 'theme' | 'digest';
type TNode =
  | {id: string; kind: 'root'; label: string; children: TNode[]}
  | {id: string; kind: 'theme'; label: string; themeIndex: number; children: TNode[]}
  | {id: string; kind: 'digest'; label: string; digest: Digest; children: TNode[]};

type Tier = 'frontier' | 'focus' | 'trail' | 'dim';
type Box = {w: number; h: number; font: number; lines: number; opacity: number};

export default function KnowledgeTree({
  themes,
  onOpen,
}: {
  themes: Cluster[];
  onOpen: (digest: Digest) => void;
}): React.JSX.Element {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [related, setRelated] = useState<Record<string, Neighbour[]>>({});
  const [focusId, setFocusId] = useState<string>(ROOT);
  const [viewport, setViewport] = useState<{w: number; h: number}>({w: 0, h: 0});

  const onSurfaceLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setViewport(prev =>
      prev.w === width && prev.h === height ? prev : {w: width, h: height},
    );
  }, []);

  const onReset = useCallback(() => {
    setExpanded(new Set());
    setFocusId(ROOT);
  }, []);

  const onNodePress = useCallback(
    async (node: TNode) => {
      // Re-tapping the node you are already focused on: a leaf digest (nothing
      // left to expand) opens so you can read it; anything with children
      // collapses. Tapping any other node focuses it (and expands it, loading
      // related digests once).
      if (node.id === focusId && expanded.has(node.id)) {
        if (node.kind === 'digest' && node.children.length === 0) {
          onOpen(node.digest);
          return;
        }
        setExpanded(prev => withoutSubtree(prev, node.id));
        setFocusId(parentIdOf(node.id));
        return;
      }
      setFocusId(node.id);
      setExpanded(prev => (prev.has(node.id) ? prev : new Set(prev).add(node.id)));
      if (node.kind === 'digest' && related[node.digest.id] === undefined) {
        const found = await engine.related(node.digest);
        setRelated(prev => ({...prev, [node.digest.id]: found}));
      }
    },
    [focusId, expanded, related, onOpen],
  );

  const model = useMemo(
    () => buildModel(themes, expanded, related, focusId),
    [themes, expanded, related, focusId],
  );
  const {positions, width, height} = layoutTree(model.sized);
  const zoom = useZoom(viewport, positions, model, width, height);

  return (
    <View style={styles.panel} testID="superdigest-tree">
      <View style={styles.bar}>
        <Text style={styles.barTitle}>Knowledge map</Text>
        {expanded.size > 0 ? (
          <Pressable testID="superdigest-map-reset" onPress={onReset}>
            <Text style={styles.barAction}>Reset</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.surface} testID="superdigest-tree-surface" onLayout={onSurfaceLayout}>
        <View
          testID="superdigest-tree-canvas"
          style={[
            styles.canvas,
            {width, height, left: zoom.left, top: zoom.top, transform: [{scale: zoom.scale}]},
          ]}>
          {model.edges.map(([from, to]) => (
            <Elbow
              key={`${from}>${to}`}
              from={edgeStart(positions[from], model.boxes[from])}
              to={edgeEnd(positions[to], model.boxes[to])}
            />
          ))}
          {model.nodes.map(node => (
            <NodeView
              key={node.id}
              node={node}
              point={positions[node.id]}
              box={model.boxes[node.id]}
              onPress={onNodePress}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

// Auto-zoom: scale and position the stage so the focused node and its children
// (the frontier) sit centred in the pane, never magnified past 1:1. Off-frontier
// levels fall outside and are clipped, leaving a readable lowest level.
function useZoom(
  viewport: {w: number; h: number},
  positions: Record<string, Point>,
  model: Model,
  width: number,
  height: number,
): {scale: number; left: number; top: number} {
  return useMemo(() => {
    if (viewport.w <= 0 || viewport.h <= 0) {
      return {scale: 1, left: 0, top: 0};
    }
    const focusBox = boundingBox(model.focusRegion, positions, model.boxes);
    const innerW = Math.max(1, viewport.w - 2 * VIEWPORT_PADDING);
    const innerH = Math.max(1, viewport.h - 2 * VIEWPORT_PADDING);
    const scale = Math.min(
      MAX_ZOOM,
      innerW / Math.max(1, focusBox.w),
      innerH / Math.max(1, focusBox.h),
    );
    const left = viewport.w / 2 - (1 - scale) * (width / 2) - scale * focusBox.cx;
    const top = viewport.h / 2 - (1 - scale) * (height / 2) - scale * focusBox.cy;
    return {scale, left, top};
  }, [viewport, positions, model, width, height]);
}

type Model = {
  sized: SizedNode;
  nodes: TNode[];
  boxes: Record<string, Box>;
  edges: Array<[string, string]>;
  focusRegion: string[];
};

function buildModel(
  themes: Cluster[],
  expanded: Set<string>,
  related: Record<string, Neighbour[]>,
  focusId: string,
): Model {
  const root = buildStructure(themes, expanded, related);

  const nodes: TNode[] = [];
  const parentOf: Record<string, string> = {};
  const depthOf: Record<string, number> = {};
  const childIdsOf: Record<string, string[]> = {};
  const walk = (node: TNode, parent: string | null, depth: number) => {
    nodes.push(node);
    depthOf[node.id] = depth;
    childIdsOf[node.id] = node.children.map(child => child.id);
    if (parent !== null) {
      parentOf[node.id] = parent;
    }
    node.children.forEach(child => walk(child, node.id, depth + 1));
  };
  walk(root, null, 0);

  const ancestors = ancestorsOf(focusId, parentOf);
  const focusChildren = new Set(childIdsOf[focusId] ?? []);
  const focusDepth = depthOf[focusId] ?? 0;

  const boxes: Record<string, Box> = {};
  for (const node of nodes) {
    const tier = tierOf(node.id, focusId, focusChildren, ancestors);
    boxes[node.id] = boxFor(tier, focusDepth - depthOf[node.id]);
  }

  const sized = toSized(root, boxes);
  const edges = collectEdges(root);
  const focusRegion = [focusId, ...(childIdsOf[focusId] ?? [])];
  return {sized, nodes, boxes, edges, focusRegion};
}

function buildStructure(
  themes: Cluster[],
  expanded: Set<string>,
  related: Record<string, Neighbour[]>,
): TNode {
  const digestNode = (id: string, digest: Digest, depth: number): TNode => {
    const grow = expanded.has(id) && depth < MAX_DEPTH;
    const children = grow
      ? (related[digest.id] ?? [])
          .slice(0, RELATED)
          .map(n => digestNode(`${id}/d${n.digest.id}`, n.digest, depth + 1))
      : [];
    return {id, kind: 'digest', label: lead(digest.text), digest, children};
  };
  return {
    id: ROOT,
    kind: 'root',
    label: 'SuperDigest',
    children: themes.map((theme, index) => {
      const id = `t${index}`;
      const children = expanded.has(id)
        ? theme.members.map(member => digestNode(`${id}/d${member.id}`, member, 2))
        : [];
      const label = `${theme.label || 'Theme'} (${theme.members.length})`;
      return {id, kind: 'theme', label, themeIndex: index, children};
    }),
  };
}

// A short, clean lead for a leaf label: the opening of the passage, cut at a
// word boundary with an ellipsis when it runs long.
function lead(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= LEAF_LEAD) {
    return trimmed;
  }
  const cut = trimmed.slice(0, LEAF_LEAD);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function withoutSubtree(expanded: Set<string>, id: string): Set<string> {
  return new Set([...expanded].filter(x => x !== id && !x.startsWith(`${id}/`)));
}

function parentIdOf(id: string): string {
  const slash = id.lastIndexOf('/');
  return slash === -1 ? ROOT : id.slice(0, slash);
}

function ancestorsOf(focusId: string, parentOf: Record<string, string>): Set<string> {
  const path = new Set<string>([focusId]);
  let current: string | undefined = parentOf[focusId];
  while (current !== undefined) {
    path.add(current);
    current = parentOf[current];
  }
  return path;
}

function tierOf(
  id: string,
  focusId: string,
  focusChildren: Set<string>,
  ancestors: Set<string>,
): Tier {
  if (focusChildren.has(id)) {
    return 'frontier';
  }
  if (id === focusId) {
    return 'focus';
  }
  if (ancestors.has(id)) {
    return 'trail';
  }
  return 'dim';
}

function boxFor(tier: Tier, levelsAbove: number): Box {
  if (tier === 'frontier') {
    return {w: 210, h: 66, font: 15, lines: 3, opacity: 1};
  }
  if (tier === 'focus') {
    return {w: 150, h: 48, font: 13, lines: 2, opacity: 1};
  }
  if (tier === 'trail') {
    return {w: Math.max(72, 120 - 12 * (levelsAbove - 1)), h: 34, font: 11, lines: 1, opacity: 0.7};
  }
  return {w: 86, h: 30, font: 10, lines: 1, opacity: 0.4};
}

function toSized(node: TNode, boxes: Record<string, Box>): SizedNode {
  const box = boxes[node.id];
  return {
    id: node.id,
    width: box.w,
    height: box.h,
    children: node.children.map(child => toSized(child, boxes)),
  };
}

function collectEdges(root: TNode): Array<[string, string]> {
  const edges: Array<[string, string]> = [];
  const walk = (node: TNode) => {
    for (const child of node.children) {
      edges.push([node.id, child.id]);
      walk(child);
    }
  };
  walk(root);
  return edges;
}

function boundingBox(
  ids: string[],
  positions: Record<string, Point>,
  boxes: Record<string, Box>,
): {cx: number; cy: number; w: number; h: number} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const id of ids) {
    const point = positions[id];
    const box = boxes[id];
    minX = Math.min(minX, point.x - box.w / 2);
    maxX = Math.max(maxX, point.x + box.w / 2);
    minY = Math.min(minY, point.y - box.h / 2);
    maxY = Math.max(maxY, point.y + box.h / 2);
  }
  return {cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY};
}

function edgeStart(point: Point, box: Box): Point {
  return {x: point.x + box.w / 2, y: point.y};
}

function edgeEnd(point: Point, box: Box): Point {
  return {x: point.x - box.w / 2, y: point.y};
}

function NodeView({
  node,
  point,
  box,
  onPress,
}: {
  node: TNode;
  point: Point;
  box: Box;
  onPress: (node: TNode) => void;
}): React.JSX.Element {
  const kindStyle = styleForKind(node.kind);
  return (
    <Pressable
      testID={`superdigest-tree-${node.id}`}
      onPress={() => onPress(node)}
      style={[
        styles.node,
        kindStyle.node,
        {
          left: point.x - box.w / 2,
          top: point.y - box.h / 2,
          width: box.w,
          height: box.h,
          opacity: box.opacity,
        },
      ]}>
      <Text
        style={[styles.nodeLabel, kindStyle.label, {fontSize: box.font}]}
        numberOfLines={box.lines}>
        {node.label}
      </Text>
    </Pressable>
  );
}

function styleForKind(kind: Kind): {node: object; label: object} {
  if (kind === 'root') {
    return {node: styles.rootNode, label: styles.rootLabel};
  }
  if (kind === 'theme') {
    return {node: styles.themeNode, label: styles.themeLabel};
  }
  return {node: styles.digestNode, label: styles.digestLabel};
}

function Elbow({from, to}: {from: Point; to: Point}): React.JSX.Element {
  const midX = (from.x + to.x) / 2;
  return (
    <>
      <View
        style={[styles.edge, {left: from.x, top: from.y - EDGE / 2, width: Math.max(0, midX - from.x), height: EDGE}]}
      />
      <View
        style={[
          styles.edge,
          {left: midX - EDGE / 2, top: Math.min(from.y, to.y), width: EDGE, height: Math.abs(to.y - from.y)},
        ]}
      />
      <View
        style={[styles.edge, {left: midX, top: to.y - EDGE / 2, width: Math.max(0, to.x - midX), height: EDGE}]}
      />
    </>
  );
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
  barTitle: {fontSize: 13, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: COLORS.muted},
  barAction: {fontSize: 16, color: COLORS.ink, fontWeight: '600'},
  surface: {flex: 1, position: 'relative', overflow: 'hidden'},
  canvas: {position: 'absolute'},
  edge: {position: 'absolute', backgroundColor: COLORS.muted},
  node: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.ink,
    borderRadius: RADIUS,
    backgroundColor: COLORS.paper,
  },
  nodeLabel: {textAlign: 'center', color: COLORS.ink},
  rootNode: {backgroundColor: COLORS.ink, borderColor: COLORS.ink},
  rootLabel: {color: COLORS.paper, fontWeight: '700'},
  themeNode: {borderColor: COLORS.ink},
  themeLabel: {fontWeight: '700'},
  digestNode: {borderColor: COLORS.hair},
  digestLabel: {},
});
