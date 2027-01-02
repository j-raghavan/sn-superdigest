jest.mock('../src/native/engine', () => ({engine: {}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeTree from '../src/ui/KnowledgeTree';
import {flatStyle, makeDigest, textOf} from './helpers/render';
import type {Cluster} from '../src/native/engine';

const mockOpen = jest.fn();

beforeEach(() => {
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

test('bolds the theme keyword inside a revealed digest leaf', async () => {
  const renderer = await render([
    {
      label: 'Focus',
      keywords: ['focus'],
      summary: 's',
      members: [makeDigest({id: '1', text: 'focus and flow'})],
    },
  ]);

  await tap(renderer, 'superdigest-tree-t0'); // reveal the theme's digests
  const bold = renderer.root.findAll(
    node =>
      String(node.type) === 'Text' &&
      node.props.children === 'focus' &&
      flatStyle(node.props.style).fontWeight === '700',
  );
  expect(bold).toHaveLength(1);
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

test('re-focusing an already-expanded theme keeps it expanded', async () => {
  const renderer = await render([theme('Focus', ['1']), theme('Other', ['9'])]);

  await tap(renderer, 'superdigest-tree-t0'); // expand and focus t0
  await tap(renderer, 'superdigest-tree-t1'); // expand and focus t1; t0 stays expanded
  // t0 is expanded but not the focus: tapping it re-focuses without collapsing.
  await tap(renderer, 'superdigest-tree-t0');
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1'})).toBeTruthy();
  expect(widthOf(renderer, 'superdigest-tree-t0/d1')).toBe(210);
});

test('tapping a digest opens it on the first tap', async () => {
  const renderer = await render([theme('Focus', ['1'])]);

  await tap(renderer, 'superdigest-tree-t0'); // reveal the theme's digests
  await tap(renderer, 'superdigest-tree-t0/d1'); // a single tap opens the digest
  expect(mockOpen).toHaveBeenCalledTimes(1);
  expect(mockOpen.mock.calls[0][0]).toMatchObject({id: '1'});
  // Opening does not collapse the branch: the digest is still on screen.
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1'})).toBeTruthy();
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
  await tap(renderer, 'superdigest-tree-t0'); // focus is now a theme

  await act(async () => {
    renderer.update(<KnowledgeTree themes={[]} onOpen={mockOpen} />);
  });

  // The focused id is gone; only the root is left and nothing throws.
  expect(renderer.root.findByProps({testID: 'superdigest-tree-root'})).toBeTruthy();
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0'})).toHaveLength(0);
});

test('falls back to the root when a measured map loses its focused theme', async () => {
  const themes = [theme('One', ['1']), theme('Two', ['2']), theme('Three', ['3'])];
  const renderer = await render(themes);
  await measure(renderer, 800, 600);
  await tap(renderer, 'superdigest-tree-t2'); // focus the theme about to be hidden

  await act(async () => {
    renderer.update(<KnowledgeTree themes={themes.slice(0, 2)} onOpen={mockOpen} />);
  });

  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t2'})).toHaveLength(0);
  // The remaining themes are the readable frontier, at a real zoom.
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(210);
  expect(Number.isFinite(canvasScale(renderer))).toBe(true);
});

test('fewer themes zoom in when height is what limits the map', async () => {
  const themes = Array.from({length: 15}, (_, i) => theme(`T${i}`, [`${i}`]));
  const renderer = await render(themes);
  await measure(renderer, 900, 900);
  const crowded = canvasScale(renderer);

  await act(async () => {
    renderer.update(<KnowledgeTree themes={themes.slice(0, 5)} onOpen={mockOpen} />);
  });
  expect(canvasScale(renderer)).toBeGreaterThan(crowded);
});
