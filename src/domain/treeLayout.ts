// Lays out a node-link tree left to right: depth sets the column (x), and a
// post-order walk stacks the leaves into rows (y) with each parent centred on
// its children. Pure and deterministic, so the knowledge-graph map can be laid
// out and unit-tested without rendering. The UI reads parent/child from the same
// tree it passes in, so it can draw an edge for every parent-to-child pair.

export type LayoutNode = {
  id: string;
  children: LayoutNode[];
};

export type Point = {x: number; y: number};

export type TreeLayout = {
  positions: Record<string, Point>;
  width: number;
  height: number;
};

export type LayoutOptions = {
  colWidth: number;
  rowHeight: number;
};

export const DEFAULT_LAYOUT: LayoutOptions = {colWidth: 180, rowHeight: 76};

export function layoutTree(
  root: LayoutNode,
  options: LayoutOptions = DEFAULT_LAYOUT,
): TreeLayout {
  const positions: Record<string, Point> = {};
  const {colWidth, rowHeight} = options;
  let nextRow = 0;
  let maxDepth = 0;

  const place = (node: LayoutNode, depth: number): number => {
    maxDepth = Math.max(maxDepth, depth);
    const x = depth * colWidth + colWidth / 2;
    let y: number;
    if (node.children.length === 0) {
      y = nextRow * rowHeight + rowHeight / 2;
      nextRow += 1;
    } else {
      const childCentres = node.children.map(child => place(child, depth + 1));
      y = (childCentres[0] + childCentres[childCentres.length - 1]) / 2;
    }
    positions[node.id] = {x, y};
    return y;
  };

  // Placing the root always lands at least one leaf row, so nextRow >= 1 here.
  place(root, 0);
  return {
    positions,
    width: (maxDepth + 1) * colWidth,
    height: nextRow * rowHeight,
  };
}
