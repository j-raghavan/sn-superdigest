const mockRelated = jest.fn();

jest.mock('../src/native/engine', () => ({
  engine: {related: (digest: unknown) => mockRelated(digest)},
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeTree from '../src/ui/KnowledgeTree';
import {makeDigest, textOf} from './helpers/render';
import type {Cluster, Neighbour} from '../src/native/engine';

beforeEach(() => {
  mockRelated.mockReset().mockResolvedValue([]);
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

async function render(props: Partial<React.ComponentProps<typeof KnowledgeTree>>) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <KnowledgeTree
        themes={props.themes ?? []}
        fullScreen={props.fullScreen ?? false}
        onToggleFullScreen={props.onToggleFullScreen ?? jest.fn()}
        onSelectTheme={props.onSelectTheme ?? jest.fn()}
      />,
    );
  });
  return renderer!;
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test('shows the root fanning out to a node per theme, collapsed', async () => {
  const renderer = await render({
    themes: [theme('Focus', ['1', '2']), theme('Garden', ['3']), theme('', ['4'])],
  });
  const content = textOf(renderer.toJSON());
  expect(content).toContain('SuperDigest');
  expect(content).toContain('Focus');
  expect(content).toContain('Garden');
  // A theme with no label falls back to a generic name.
  expect(content).toContain('Theme');
  expect(content).toContain('Expand');
  // Digests are hidden until a theme is expanded.
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'})).toHaveLength(0);
});

test('expanding a theme selects it and grows its digests, and collapses again', async () => {
  const onSelectTheme = jest.fn();
  const renderer = await render({themes: [theme('Focus', ['1', '2'])], onSelectTheme});

  await tap(renderer, 'superdigest-tree-t0');
  expect(onSelectTheme).toHaveBeenCalledWith(0);
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1'})).toBeTruthy();
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d2'})).toBeTruthy();

  await tap(renderer, 'superdigest-tree-t0');
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'})).toHaveLength(0);
});

test('expanding a digest loads related once, caches it, and caps the depth', async () => {
  mockRelated.mockResolvedValue([neighbour('9')]);
  const renderer = await render({themes: [theme('Focus', ['1'])]});

  await tap(renderer, 'superdigest-tree-t0'); // theme -> digest 1 (depth 2)
  await tap(renderer, 'superdigest-tree-t0/d1'); // load related of 1 -> 9 (depth 3)
  expect(mockRelated).toHaveBeenCalledTimes(1);
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1/d9'})).toBeTruthy();

  await tap(renderer, 'superdigest-tree-t0/d1/d9'); // load related of 9 -> 9 (depth 4)
  expect(mockRelated).toHaveBeenCalledTimes(2);
  const deep = 'superdigest-tree-t0/d1/d9/d9';
  expect(renderer.root.findByProps({testID: deep})).toBeTruthy();

  await tap(renderer, deep); // depth 4: capped, no children, related already cached
  expect(mockRelated).toHaveBeenCalledTimes(2);
  expect(
    renderer.root.findAllByProps({testID: `${deep}/d9`}),
  ).toHaveLength(0);
});

test('a tapped digest expands before its related digests have loaded', async () => {
  let resolve: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValue(new Promise<Neighbour[]>(r => (resolve = r)));
  const renderer = await render({themes: [theme('Focus', ['1'])]});

  await tap(renderer, 'superdigest-tree-t0');
  await tap(renderer, 'superdigest-tree-t0/d1');
  // The node is expanded but, until related loads, it has no children yet.
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1'})).toBeTruthy();
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1/d9'})).toHaveLength(0);

  await act(async () => resolve([neighbour('9')]));
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1/d9'})).toBeTruthy();
});

function scaleOf(renderer: ReactTestRenderer.ReactTestRenderer): number {
  const style = renderer.root.findByProps({testID: 'superdigest-tree-canvas'}).props
    .style as Array<{transform?: Array<{scale: number}>}>;
  const flat = Object.assign({}, ...style) as {transform: Array<{scale: number}>};
  return flat.transform[0].scale;
}

test('scales the tree to fit the measured pane, and resets back to the themes', async () => {
  const renderer = await render({themes: [theme('Focus', ['1', '2', '3'])]});

  // Before the pane is measured the tree renders at 1:1.
  expect(scaleOf(renderer)).toBe(1);

  // Expand the theme so the tree is taller than a small pane.
  await tap(renderer, 'superdigest-tree-t0');
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-tree-surface'})
      .props.onLayout({nativeEvent: {layout: {width: 200, height: 160}}});
  });
  // A second layout with the same size is a no-op (dedupes the state update).
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-tree-surface'})
      .props.onLayout({nativeEvent: {layout: {width: 200, height: 160}}});
  });
  expect(scaleOf(renderer)).toBeLessThan(1);

  // Reset collapses everything back to the themes.
  await tap(renderer, 'superdigest-map-reset');
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID: 'superdigest-map-reset'})).toHaveLength(0);
});

test('full screen offers Minimize and toggles back', async () => {
  const onToggleFullScreen = jest.fn();
  const renderer = await render({
    themes: [theme('Focus', ['1'])],
    fullScreen: true,
    onToggleFullScreen,
  });
  expect(textOf(renderer.toJSON())).toContain('Minimize');

  await tap(renderer, 'superdigest-map-expand');
  expect(onToggleFullScreen).toHaveBeenCalled();
});
