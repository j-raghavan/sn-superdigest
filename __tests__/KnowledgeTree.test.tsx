const mockRelated = jest.fn();

jest.mock('../src/native/engine', () => ({
  engine: {related: (digest: unknown) => mockRelated(digest)},
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeTree from '../src/ui/KnowledgeTree';
import {makeDigest, textOf} from './helpers/render';
import type {Cluster, Neighbour} from '../src/native/engine';

const mockOpen = jest.fn();

beforeEach(() => {
  mockRelated.mockReset().mockResolvedValue([]);
  mockOpen.mockReset();
});

function theme(label: string, ids: string[]): Cluster {
  return {
    label,
    keywords: [label],
    summary: label,
    members: ids.map(id => makeDigest({id, text: `digest ${id}`})),
  };
}

function neighbour(id: string): Neighbour {
  return {
    digest: makeDigest({id, text: `digest ${id}`}),
    similarity: 0.5,
    sharedTerms: ['x'],
    approved: false,
  };
}

async function render(themes: Cluster[]) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <KnowledgeTree themes={themes} onOpen={mockOpen} />,
    );
  });
  return renderer!;
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

function measure(renderer: ReactTestRenderer.ReactTestRenderer, w: number, h: number) {
  return act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-tree-surface'})
      .props.onLayout({nativeEvent: {layout: {width: w, height: h}}});
  });
}

function widthOf(renderer: ReactTestRenderer.ReactTestRenderer, testID: string): number {
  const style = renderer.root.findByProps({testID}).props.style as object[];
  return (Object.assign({}, ...style) as {width: number}).width;
}

function canvasScale(renderer: ReactTestRenderer.ReactTestRenderer): number {
  const style = renderer.root.findByProps({testID: 'superdigest-tree-canvas'}).props
    .style as object[];
  const flat = Object.assign({}, ...style) as {transform: Array<{scale: number}>};
  return flat.transform[0].scale;
}

test('opens on the root with its themes as the readable frontier', async () => {
  const renderer = await render([theme('Focus', ['1', '2']), theme('', ['3'])]);
  const content = textOf(renderer.toJSON());
  expect(content).toContain('SuperDigest');
  expect(content).toContain('Focus');
  expect(content).toContain('Theme'); // empty label falls back
  // Themes are the frontier (largest tier) while focus is the root.
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(210);
  // Digests are hidden until a theme is focused.
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'})).toHaveLength(0);

  // Tapping the root while it is already the (unexpanded) focus is a no-op.
  await tap(renderer, 'superdigest-tree-root');
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(210);
});

test('shortens a long leaf label to a lead with an ellipsis', async () => {
  const long =
    'This is a very long passage that certainly exceeds the leaf lead length by a wide margin';
  const unbroken = 'x'.repeat(80); // no spaces: cut falls back to a hard slice
  const renderer = await render([
    {
      label: 'Focus',
      keywords: ['x'],
      summary: 's',
      members: [makeDigest({id: '1', text: long}), makeDigest({id: '2', text: unbroken})],
    },
  ]);

  await tap(renderer, 'superdigest-tree-t0'); // focus theme, reveal the members
  const content = textOf(renderer.toJSON());
  expect(content).toContain('…');
  expect(content).not.toContain(long);
  expect(content).not.toContain(unbroken);
});

test('focusing a theme enlarges its digests and shrinks the rest', async () => {
  const renderer = await render([theme('Focus', ['1', '2']), theme('Other', ['9'])]);

  await tap(renderer, 'superdigest-tree-t0');

  // The focused theme's digests are the frontier (biggest)...
  expect(widthOf(renderer, 'superdigest-tree-t0/d1')).toBe(210);
  // ...the focused theme itself is smaller...
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(150);
  // ...the root is a shrunken trail...
  expect(widthOf(renderer, 'superdigest-tree-root')).toBe(120);
  // ...and the other, off-path theme is dimmed smallest.
  expect(widthOf(renderer, 'superdigest-tree-t1')).toBe(86);
});

test('tapping the focused node again collapses it', async () => {
  const renderer = await render([theme('Focus', ['1', '2'])]);

  await tap(renderer, 'superdigest-tree-t0'); // expand
  expect(widthOf(renderer, 'superdigest-tree-t0/d1')).toBe(210);

  await tap(renderer, 'superdigest-tree-t0'); // same focused node: collapse
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'})).toHaveLength(0);
  // Focus fell back to the root, so the themes are the frontier again.
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(210);
});

test('re-tapping a focused leaf digest opens it instead of collapsing', async () => {
  // No related digests, so the member digest is a leaf once focused.
  const renderer = await render([theme('Focus', ['1'])]);

  await tap(renderer, 'superdigest-tree-t0'); // focus theme, show member
  await tap(renderer, 'superdigest-tree-t0/d1'); // focus the leaf, load related -> none
  expect(mockOpen).not.toHaveBeenCalled();

  await tap(renderer, 'superdigest-tree-t0/d1'); // leaf, nothing to expand: open it
  expect(mockOpen).toHaveBeenCalledTimes(1);
  expect(mockOpen.mock.calls[0][0]).toMatchObject({id: '1'});
  // Opening does not collapse the branch: the leaf is still on screen.
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1'})).toBeTruthy();
});

test('focusing a digest walks the related graph, loading once and capping depth', async () => {
  mockRelated.mockResolvedValue([neighbour('9')]);
  const renderer = await render([theme('Focus', ['1'])]);

  await tap(renderer, 'superdigest-tree-t0'); // focus theme
  await tap(renderer, 'superdigest-tree-t0/d1'); // focus digest, load related -> 9
  expect(mockRelated).toHaveBeenCalledTimes(1);
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1/d9'})).toBeTruthy();

  await tap(renderer, 'superdigest-tree-t0/d1/d9'); // depth 3 -> load 9's related
  expect(mockRelated).toHaveBeenCalledTimes(2);
  const deep = 'superdigest-tree-t0/d1/d9/d9';
  expect(renderer.root.findByProps({testID: deep})).toBeTruthy();

  await tap(renderer, deep); // depth 4: capped, no new children, related cached
  expect(mockRelated).toHaveBeenCalledTimes(2);
  expect(renderer.root.findAllByProps({testID: `${deep}/d9`})).toHaveLength(0);

  // Re-focusing an already-expanded ancestor keeps it expanded...
  await tap(renderer, 'superdigest-tree-t0/d1');
  // ...and tapping it again collapses it, removing its whole subtree.
  await tap(renderer, 'superdigest-tree-t0/d1');
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1/d9'})).toHaveLength(0);

  // Tapping an ancestor re-focuses it: the themes become the frontier again.
  await tap(renderer, 'superdigest-tree-root');
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(210);
});

test('a focused digest expands before its related digests have loaded', async () => {
  let resolve: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValue(new Promise<Neighbour[]>(r => (resolve = r)));
  const renderer = await render([theme('Focus', ['1'])]);

  await tap(renderer, 'superdigest-tree-t0');
  await tap(renderer, 'superdigest-tree-t0/d1');
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1/d9'})).toHaveLength(0);

  await act(async () => resolve([neighbour('9')]));
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1/d9'})).toBeTruthy();
});

test('auto-zooms onto the focus when measured, and resets back to the themes', async () => {
  const renderer = await render([theme('Focus', ['1', '2', '3'])]);
  expect(canvasScale(renderer)).toBe(1); // unmeasured

  await tap(renderer, 'superdigest-tree-t0');
  await measure(renderer, 200, 160);
  await measure(renderer, 200, 160); // identical layout is a no-op
  expect(canvasScale(renderer)).toBeLessThan(1);

  await tap(renderer, 'superdigest-map-reset');
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID: 'superdigest-map-reset'})).toHaveLength(0);
});

test('tolerates a focus whose node disappears when the themes change', async () => {
  const renderer = await render([theme('Focus', ['1'])]);
  await tap(renderer, 'superdigest-tree-t0');
  await tap(renderer, 'superdigest-tree-t0/d1'); // focus is now a member digest

  await act(async () => {
    renderer.update(<KnowledgeTree themes={[]} onOpen={mockOpen} />);
  });

  // The focused id is gone; only the root is left and nothing throws.
  expect(renderer.root.findByProps({testID: 'superdigest-tree-root'})).toBeTruthy();
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0'})).toHaveLength(0);
});
