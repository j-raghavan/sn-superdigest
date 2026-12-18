import {layoutTree} from '../src/domain/treeLayout';

test('a lone root sits in the first column, sized to itself', () => {
  const {positions, width, height} = layoutTree({
    id: 'root',
    width: 100,
    height: 40,
    children: [],
  });
  expect(positions.root).toEqual({x: 50, y: 20});
  expect(width).toBe(100);
  expect(height).toBe(40);
});

test('columns follow the widest node per depth; parents centre on children', () => {
  const tree = {
    id: 'root',
    width: 100,
    height: 40,
    children: [
      {id: 't0', width: 60, height: 30, children: []},
      {
        id: 't1',
        width: 60,
        height: 30,
        children: [
          {id: 'd1', width: 200, height: 64, children: []},
          {id: 'd2', width: 200, height: 64, children: []},
        ],
      },
    ],
  };

  const {positions, width, height} = layoutTree(tree, {colGap: 36, rowGap: 16});

  // Columns: depth0 left 0, depth1 left 136, depth2 left 232.
  expect(positions.root.x).toBe(50); // 0 + 100/2
  expect(positions.t0.x).toBe(166); // 136 + 60/2
  expect(positions.d1.x).toBe(332); // 232 + 200/2

  // Leaves stack by their own heights with the row gap between them.
  expect(positions.t0.y).toBe(15);
  expect(positions.d1.y).toBe(78);
  expect(positions.d2.y).toBe(158);

  // Parents centre between their first and last child.
  expect(positions.t1.y).toBe((positions.d1.y + positions.d2.y) / 2);
  expect(positions.root.y).toBe((positions.t0.y + positions.t1.y) / 2);

  expect(width).toBe(432); // 232 + 200
  expect(height).toBe(190); // d2 bottom: 158 + 64/2
});
