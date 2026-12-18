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
  const renderer = await render({
    themes: [theme('Focus', ['1', '2']), theme('', ['3'])],
  });
  const content = textOf(renderer.toJSON());
  expect(content).toContain('SuperDigest');
  expect(content).toContain('Focus');
  expect(content).toContain('Theme'); // empty label falls back
  expect(content).toContain('Expand');
  // Themes are the frontier (largest tier) while focus is the root.
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(210);
  // Digests are hidden until a theme is focused.
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1'})).toHaveLength(0);
});

test('focusing a theme enlarges its digests and shrinks the rest', async () => {
  const onSelectTheme = jest.fn();
  const renderer = await render({
    themes: [theme('Focus', ['1', '2']), theme('Other', ['9'])],
    onSelectTheme,
  });

  await tap(renderer, 'superdigest-tree-t0');
  expect(onSelectTheme).toHaveBeenCalledWith(0);

  // The focused theme's digests are the frontier (biggest)...
  expect(widthOf(renderer, 'superdigest-tree-t0/d1')).toBe(210);
  // ...the focused theme itself is smaller...
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(150);
  // ...the root is a shrunken trail...
  expect(widthOf(renderer, 'superdigest-tree-root')).toBe(120);
  // ...and the other, off-path theme is dimmed smallest.
  expect(widthOf(renderer, 'superdigest-tree-t1')).toBe(86);

  // Re-tapping the focused theme keeps it expanded (no collapse on tap).
  await tap(renderer, 'superdigest-tree-t0');
  expect(widthOf(renderer, 'superdigest-tree-t0/d1')).toBe(210);
});

test('tolerates a focus whose node disappears when the themes change', async () => {
  const renderer = await render({themes: [theme('Focus', ['1'])]});
  await tap(renderer, 'superdigest-tree-t0');
  await tap(renderer, 'superdigest-tree-t0/d1'); // focus is now a member digest

  await act(async () => {
    renderer.update(
      <KnowledgeTree
        themes={[]}
        fullScreen={false}
        onToggleFullScreen={jest.fn()}
        onSelectTheme={jest.fn()}
      />,
    );
  });

  // The focused id is gone; only the root is left and nothing throws.
  expect(renderer.root.findByProps({testID: 'superdigest-tree-root'})).toBeTruthy();
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0'})).toHaveLength(0);
});

test('focusing a digest walks the related graph, loading once and capping depth', async () => {
  mockRelated.mockResolvedValue([neighbour('9')]);
  const renderer = await render({themes: [theme('Focus', ['1'])]});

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

  // Tapping the root re-focuses it: the themes become the frontier again.
  await tap(renderer, 'superdigest-tree-root');
  expect(widthOf(renderer, 'superdigest-tree-t0')).toBe(210);
});

test('a focused digest expands before its related digests have loaded', async () => {
  let resolve: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValue(new Promise<Neighbour[]>(r => (resolve = r)));
  const renderer = await render({themes: [theme('Focus', ['1'])]});

  await tap(renderer, 'superdigest-tree-t0');
  await tap(renderer, 'superdigest-tree-t0/d1');
  expect(renderer.root.findAllByProps({testID: 'superdigest-tree-t0/d1/d9'})).toHaveLength(0);

  await act(async () => resolve([neighbour('9')]));
  expect(renderer.root.findByProps({testID: 'superdigest-tree-t0/d1/d9'})).toBeTruthy();
});

test('auto-zooms onto the focus when measured, and resets back to the themes', async () => {
  const renderer = await render({themes: [theme('Focus', ['1', '2', '3'])]});
  expect(canvasScale(renderer)).toBe(1); // unmeasured

  await tap(renderer, 'superdigest-tree-t0');
  await measure(renderer, 200, 160);
  await measure(renderer, 200, 160); // identical layout is a no-op
  expect(canvasScale(renderer)).toBeLessThan(1);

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
