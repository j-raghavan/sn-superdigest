import {DEFAULT_LAYOUT, layoutTree} from '../src/domain/treeLayout';

test('a lone root sits in the first column, one row tall', () => {
  const {positions, width, height} = layoutTree({id: 'root', children: []});
  const {colWidth, rowHeight} = DEFAULT_LAYOUT;
  expect(positions.root).toEqual({x: colWidth / 2, y: rowHeight / 2});
  expect(width).toBe(colWidth);
  expect(height).toBe(rowHeight);
});

test('depth sets the column, leaves stack, and parents centre on their children', () => {
  const tree = {
    id: 'root',
    children: [
      {id: 't0', children: []},
      {
        id: 't1',
        children: [
          {id: 'd1', children: []},
          {id: 'd2', children: []},
        ],
      },
    ],
  };

  const {positions, width, height} = layoutTree(tree);
  const {colWidth, rowHeight} = DEFAULT_LAYOUT;

  // Columns by depth.
  expect(positions.root.x).toBe(colWidth / 2);
  expect(positions.t0.x).toBe(colWidth + colWidth / 2);
  expect(positions.d1.x).toBe(2 * colWidth + colWidth / 2);

  // Leaves stack row by row.
  expect(positions.t0.y).toBe(rowHeight / 2);
  expect(positions.d1.y).toBe(rowHeight + rowHeight / 2);
  expect(positions.d2.y).toBe(2 * rowHeight + rowHeight / 2);

  // Parents centre between their first and last child.
  expect(positions.t1.y).toBe((positions.d1.y + positions.d2.y) / 2);
  expect(positions.root.y).toBe((positions.t0.y + positions.t1.y) / 2);

  expect(width).toBe(3 * colWidth);
  expect(height).toBe(3 * rowHeight);
});
