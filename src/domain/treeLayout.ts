// Lays out a node-link tree left to right where each node carries its own size,
// so a focus+context (fisheye) view can draw the frontier large and the levels
// above it small while keeping the branching shape. Each depth becomes a column
// as wide as its widest node; a post-order walk stacks nodes into rows by their
// own height, and every parent is centred on its children. Pure and
// deterministic, so the map can be laid out and unit-tested without rendering.

export type SizedNode = {
  id: string;
  width: number;
  height: number;
  children: SizedNode[];
};

export type Point = {x: number; y: number};

export type TreeLayout = {
  positions: Record<string, Point>;
  width: number;
  height: number;
};

export type LayoutOptions = {
  colGap: number;
  rowGap: number;
};

export const DEFAULT_LAYOUT: LayoutOptions = {colGap: 36, rowGap: 16};

export function layoutTree(
  root: SizedNode,
  options: LayoutOptions = DEFAULT_LAYOUT,
): TreeLayout {
  const {colGap, rowGap} = options;

  // Column x for each depth: left edge = sum of the widest node at each shallower
  // depth, plus a gap between columns.
  const widestByDepth: number[] = [];
  const measure = (node: SizedNode, depth: number): void => {
    widestByDepth[depth] = Math.max(widestByDepth[depth] ?? 0, node.width);
    node.children.forEach(child => measure(child, depth + 1));
  };
  measure(root, 0);

  const columnLeft: number[] = [];
  let left = 0;
  widestByDepth.forEach((widest, depth) => {
    columnLeft[depth] = left;
    left += widest + colGap;
  });

  const positions: Record<string, Point> = {};
  let cursor = 0;
  let maxBottom = 0;

  const place = (node: SizedNode, depth: number): number => {
    const x = columnLeft[depth] + node.width / 2;
    let y: number;
    if (node.children.length === 0) {
      y = cursor + node.height / 2;
      cursor += node.height + rowGap;
    } else {
      const childCentres = node.children.map(child => place(child, depth + 1));
      y = (childCentres[0] + childCentres[childCentres.length - 1]) / 2;
    }
    positions[node.id] = {x, y};
    maxBottom = Math.max(maxBottom, y + node.height / 2);
    return y;
  };

  place(root, 0);
  const lastDepth = widestByDepth.length - 1;
  return {
    positions,
    width: columnLeft[lastDepth] + widestByDepth[lastDepth],
    height: maxBottom,
  };
}
