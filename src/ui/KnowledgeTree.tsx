import React, {useCallback, useMemo, useState} from 'react';
import {LayoutChangeEvent, Pressable, StyleSheet, Text, View} from 'react-native';
import {Cluster, Digest} from '../native/engine';
import {Point, SizedNode, layoutTree} from '../domain/treeLayout';
import {leadLine} from '../domain/relations';
import {highlight, keywordTerms} from '../domain/highlight';
import {COLORS, RADIUS, SPACE} from './theme';

// The knowledge map as a focus+context (fisheye) node-link tree. You tap to
// explore: the node you focus and its children (the frontier you are reading)
// render large; the levels above shrink, fade and shorten into a trail, so the
// branching shape is kept but the lowest level is what you can actually read.
// The view auto-zooms onto that frontier. Tapping a shrunken ancestor re-focuses
// there, which is how you navigate back out. e-ink friendly: no animation.
//
// The tree is pure navigation: tap a theme to reveal its digests, tap a digest
// to open it. Cross-idea discovery lives in the graph mode, not here.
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
  | {
      id: string;
      kind: 'digest';
      label: string;
      // The parent theme's keywords, so the lead line bolds the words that place
      // this digest in the theme, matching the theme's own digest list.
      terms: string[];
      digest: Digest;
      children: TNode[];
    };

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
    (node: TNode) => {
      // A digest is a leaf: a single tap opens it to read. A theme expands to
      // reveal its digests, and collapses when you tap the one you are focused
      // on; any other node focuses (and expands) it.
      if (node.kind === 'digest') {
        onOpen(node.digest);
        return;
      }
      if (node.id === focusId && expanded.has(node.id)) {
        setExpanded(prev => without(prev, node.id));
        setFocusId(ROOT);
        return;
      }
      setFocusId(node.id);
      setExpanded(prev => (prev.has(node.id) ? prev : new Set(prev).add(node.id)));
    },
    [focusId, expanded, onOpen],
  );

  const model = useMemo(
    () => buildModel(themes, expanded, focusId),
    [themes, expanded, focusId],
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
  requestedFocus: string,
): Model {
  const root = buildStructure(themes, expanded);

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

  // The focused theme can leave the map (the reader lowered how many are shown,
  // or a reload dropped it). Fall back to the root, since the zoom needs a focus
  // that was actually laid out.
  const focusId = requestedFocus in depthOf ? requestedFocus : ROOT;
  const ancestors = ancestorsOf(focusId, parentOf);
  const focusChildren = new Set(childIdsOf[focusId]);
  const focusDepth = depthOf[focusId];

  const boxes: Record<string, Box> = {};
  for (const node of nodes) {
    const tier = tierOf(node.id, focusId, focusChildren, ancestors);
    boxes[node.id] = boxFor(tier, focusDepth - depthOf[node.id]);
  }

  const sized = toSized(root, boxes);
  const edges = collectEdges(root);
  const focusRegion = [focusId, ...childIdsOf[focusId]];
  return {sized, nodes, boxes, edges, focusRegion};
}

function buildStructure(themes: Cluster[], expanded: Set<string>): TNode {
  const digestNode = (theme: string, terms: string[], digest: Digest): TNode => ({
    id: `${theme}/d${digest.id}`,
    kind: 'digest',
    label: leadLine(digest.text, LEAF_LEAD),
    terms,
    digest,
    children: [],
  });
  return {
    id: ROOT,
    kind: 'root',
    label: 'SuperDigest',
    children: themes.map((theme, index) => {
      const id = `t${index}`;
      const terms = keywordTerms(theme.keywords);
      const children = expanded.has(id)
        ? theme.members.map(member => digestNode(id, terms, member))
        : [];
      const label = `${theme.label || 'Theme'} (${theme.members.length})`;
      return {id, kind: 'theme', label, themeIndex: index, children};
    }),
  };
}

// Themes are the only expandable nodes, so collapsing one just drops it; focus
// returns to the root.
function without(expanded: Set<string>, id: string): Set<string> {
  return new Set([...expanded].filter(x => x !== id));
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
        {node.kind === 'digest' && node.terms.length > 0
          ? highlight(node.label, node.terms).map((segment, index) => (
              <Text key={index} style={segment.match ? styles.leafMatch : undefined}>
                {segment.text}
              </Text>
            ))
          : node.label}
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
  leafMatch: {fontWeight: '700'},
  rootNode: {backgroundColor: COLORS.ink, borderColor: COLORS.ink},
  rootLabel: {color: COLORS.paper, fontWeight: '700'},
  themeNode: {borderColor: COLORS.ink},
  themeLabel: {fontWeight: '700'},
  digestNode: {borderColor: COLORS.hair},
  digestLabel: {},
});
