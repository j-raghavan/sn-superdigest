const mockThemeGraph = jest.fn();

jest.mock('../src/native/engine', () => ({
  engine: {themeGraph: () => mockThemeGraph()},
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeGraph from '../src/ui/KnowledgeGraph';
import {textOf} from './helpers/render';
import type {ThemeGraph, ThemeGraphNode} from '../src/native/engine';

const mockOpenTheme = jest.fn();

beforeEach(() => {
  mockThemeGraph.mockReset();
  mockOpenTheme.mockReset();
});

function node(label: string, size: number): ThemeGraphNode {
  return {label, size, keywords: [label.toLowerCase()], summary: label};
}

async function render() {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <KnowledgeGraph onOpenTheme={mockOpenTheme} />,
    );
  });
  return renderer!;
}

function measure(renderer: ReactTestRenderer.ReactTestRenderer, w: number, h: number) {
  return act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-graph-surface'})
      .props.onLayout({nativeEvent: {layout: {width: w, height: h}}});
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
  const renderer = await render();
  await measure(renderer, 900, 1200);

  const content = textOf(renderer.toJSON());
  expect(content).toContain('Collection');
  expect(content).toContain('AI');
  // A theme with no label falls back to "Theme".
  expect(content).toContain('Theme');
  expect(renderer.root.findByProps({testID: 'superdigest-graph-collection'})).toBeTruthy();
  expect(renderer.root.findByProps({testID: 'superdigest-graph-theme-0'})).toBeTruthy();
  expect(renderer.root.findByProps({testID: 'superdigest-graph-theme-2'})).toBeTruthy();
});

test('tapping a theme opens that theme by index', async () => {
  mockThemeGraph.mockResolvedValue({
    themes: [node('AI', 2), node('Logic', 2)],
    links: [],
  });
  const renderer = await render();
  await measure(renderer, 700, 700);

  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-graph-theme-1'}).props.onPress();
  });
  expect(mockOpenTheme).toHaveBeenCalledWith(1);
});

test('a repeated layout of the same size does not churn', async () => {
  mockThemeGraph.mockResolvedValue({themes: [node('AI', 1)], links: []});
  const renderer = await render();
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
