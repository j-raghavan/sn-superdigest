const mockThemeGraph = jest.fn();
const mockRelated = jest.fn();

jest.mock('../src/native/engine', () => ({
  engine: {
    themeGraph: () => mockThemeGraph(),
    related: (...args: unknown[]) => mockRelated(...args),
  },
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeGraph from '../src/ui/KnowledgeGraph';
import {flatStyle, makeDigest, textOf} from './helpers/render';
import type {Theme, ThemeGraph, ThemeGraphNode} from '../src/native/engine';

const mockOpenTheme = jest.fn();

beforeEach(() => {
  mockThemeGraph.mockReset();
  mockRelated.mockReset();
  mockRelated.mockResolvedValue([]);
  mockOpenTheme.mockReset();
});

function node(label: string, size: number): ThemeGraphNode {
  return {label, size, keywords: [label.toLowerCase()], summary: label};
}

function themeFor(label: string, ids: string[]): Theme {
  return {
    label,
    keywords: [label.toLowerCase()],
    summary: label,
    members: ids.map(id => makeDigest({id, text: `passage ${id}`})),
    signature: label,
    pinned: false,
    merged: false,
    custom: false,
    query: '',
    excludedIds: [],
  };
}

async function render(themes: Theme[] = []) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <KnowledgeGraph themes={themes} onOpenTheme={mockOpenTheme} />,
    );
  });
  return renderer!;
}

function measure(
  renderer: ReactTestRenderer.ReactTestRenderer,
  w: number,
  h: number,
  testID = 'superdigest-graph-surface',
) {
  return act(async () => {
    renderer.root
      .findByProps({testID})
      .props.onLayout({nativeEvent: {layout: {width: w, height: h}}});
  });
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test('shows a building message before the graph arrives', async () => {
  let resolve: (value: ThemeGraph) => void = () => {};
  mockThemeGraph.mockReturnValue(new Promise<ThemeGraph>(r => (resolve = r)));

  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('Building the graph');

  await act(async () => {
    resolve({themes: [], links: []});
  });
});

test('shows an empty message when there are no themes', async () => {
  mockThemeGraph.mockResolvedValue({themes: [], links: []});
  const renderer = await render();
  await measure(renderer, 800, 800);
  expect(textOf(renderer.toJSON())).toContain('No themes yet');
});

test('draws the collection, the themes and their counts once laid out', async () => {
  mockThemeGraph.mockResolvedValue({
    themes: [node('AI · Models', 8), node('Clustering', 4), node('', 3)],
    links: [
      {a: 0, b: 1, weight: 4, confirmed: false},
      {a: 0, b: 2, weight: 2, confirmed: true},
    ],
  });
  const renderer = await render([
    themeFor('AI · Models', ['a1', 'a2']),
    themeFor('Clustering', ['c1']),
    themeFor('', ['t1']),
  ]);
  await measure(renderer, 900, 1200);

  const content = textOf(renderer.toJSON());
  expect(content).toContain('Collection');
  expect(content).toContain('AI');
  expect(content).toContain('Theme');
  expect(renderer.root.findByProps({testID: 'superdigest-graph-collection'})).toBeTruthy();
  expect(renderer.root.findByProps({testID: 'superdigest-graph-theme-0'})).toBeTruthy();
  expect(renderer.root.findByProps({testID: 'superdigest-graph-theme-2'})).toBeTruthy();
});

test('tapping a theme drills into its passages', async () => {
  mockThemeGraph.mockResolvedValue({themes: [node('AI', 2), node('Logic', 1)], links: []});
  const renderer = await render([
    themeFor('AI', ['a', 'b']),
    themeFor('Logic', ['l']),
  ]);
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-graph-theme-0');
  await measure(renderer, 700, 700, 'superdigest-digestgraph-surface');

  expect(renderer.root.findByProps({testID: 'superdigest-digestgraph'})).toBeTruthy();
  expect(textOf(renderer.toJSON())).toContain('passage a');
});

test('Open tab from the drill-down opens the theme by index', async () => {
  mockThemeGraph.mockResolvedValue({themes: [node('AI', 1), node('Logic', 1)], links: []});
  const renderer = await render([themeFor('AI', ['a']), themeFor('Logic', ['l'])]);
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-graph-theme-1');
  await tap(renderer, 'superdigest-digestgraph-opentab');
  expect(mockOpenTheme).toHaveBeenCalledWith(1);

  await tap(renderer, 'superdigest-digestgraph-back');
  expect(renderer.root.findByProps({testID: 'superdigest-graph'})).toBeTruthy();
});

test('a theme with no backing passages stays on the graph', async () => {
  mockThemeGraph.mockResolvedValue({themes: [node('AI', 1), node('Logic', 1)], links: []});
  // Only one theme is passed, so tapping the second has nothing to drill into.
  const renderer = await render([themeFor('AI', ['a'])]);
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-graph-theme-1');
  expect(renderer.root.findAllByProps({testID: 'superdigest-digestgraph'})).toHaveLength(0);
});

test('the suggested filter hides confirmed links and explains the gap', async () => {
  mockThemeGraph.mockResolvedValue({
    themes: [node('AI', 2), node('Logic', 2)],
    links: [{a: 0, b: 1, weight: 3, confirmed: true}],
  });
  const renderer = await render([themeFor('AI', ['a']), themeFor('Logic', ['l'])]);
  await measure(renderer, 700, 700);

  expect(renderer.root.findAllByProps({testID: 'superdigest-graph-empty'})).toHaveLength(0);

  await tap(renderer, 'superdigest-graph-filter-suggested');
  expect(textOf(renderer.toJSON())).toContain('No suggested connections');

  await tap(renderer, 'superdigest-graph-filter-confirmed');
  expect(renderer.root.findAllByProps({testID: 'superdigest-graph-empty'})).toHaveLength(0);
});

test('the confirmed filter explains when nothing is confirmed yet', async () => {
  mockThemeGraph.mockResolvedValue({
    themes: [node('AI', 2), node('Logic', 2)],
    links: [{a: 0, b: 1, weight: 3, confirmed: false}],
  });
  const renderer = await render([themeFor('AI', ['a']), themeFor('Logic', ['l'])]);
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-graph-filter-confirmed');
  expect(textOf(renderer.toJSON())).toContain('No confirmed connections');
});

test('explains when there are no cross-theme connections at all', async () => {
  mockThemeGraph.mockResolvedValue({themes: [node('AI', 1), node('Logic', 1)], links: []});
  const renderer = await render([themeFor('AI', ['a']), themeFor('Logic', ['l'])]);
  await measure(renderer, 700, 700);
  expect(textOf(renderer.toJSON())).toContain('No cross-theme connections');
});

test('a repeated layout of the same size does not churn', async () => {
  mockThemeGraph.mockResolvedValue({themes: [node('AI', 1)], links: []});
  const renderer = await render([themeFor('AI', ['a'])]);
  await measure(renderer, 600, 600);
  await measure(renderer, 600, 600);
  expect(renderer.root.findByProps({testID: 'superdigest-graph-theme-0'})).toBeTruthy();
});

test('ignores a graph that resolves after the view is gone', async () => {
  let resolve: (value: ThemeGraph) => void = () => {};
  mockThemeGraph.mockReturnValue(new Promise<ThemeGraph>(r => (resolve = r)));

  const renderer = await render();
  await act(async () => {
    renderer.unmount();
  });
  await act(async () => {
    resolve({themes: [node('AI', 1)], links: []});
  });
});

test('a limit draws only the first themes and the links between them', async () => {
  mockThemeGraph.mockResolvedValue({
    themes: [node('AI', 4), node('Logic', 3), node('Sleep', 2)],
    links: [
      {a: 0, b: 1, weight: 2, confirmed: true},
      {a: 0, b: 2, weight: 1, confirmed: false},
    ],
  });
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <KnowledgeGraph themes={[]} limit={2} onOpenTheme={mockOpenTheme} />,
    );
  });
  await measure(renderer!, 700, 700);

  const has = (testID: string) => renderer.root.findAllByProps({testID}).length > 0;
  expect(has('superdigest-graph-theme-1')).toBe(true);
  expect(has('superdigest-graph-theme-2')).toBe(false);
  expect(has('superdigest-graph-empty')).toBe(false);

  // The only suggested link reaches the hidden theme, so say that, not "none".
  await tap(renderer!, 'superdigest-graph-filter-suggested');
  expect(textOf(renderer!.toJSON())).toContain('No connections between the themes shown');
});

test('draws themes that are all still empty at a real size', async () => {
  mockThemeGraph.mockResolvedValue({themes: [node('New', 0), node('Later', 0)], links: []});
  const renderer = await render([themeFor('New', []), themeFor('Later', [])]);
  await measure(renderer, 700, 700);
  const style = flatStyle(renderer.root.findByProps({testID: 'superdigest-graph-theme-0'}).props.style);
  expect(style.width).toBe(60);
  expect(Number.isFinite(style.left)).toBe(true);
});
