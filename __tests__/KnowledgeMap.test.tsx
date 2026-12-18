const mockMap = jest.fn();

jest.mock('../src/native/engine', () => ({engine: {map: () => mockMap()}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeMap from '../src/ui/KnowledgeMap';
import {makeDigest, textOf} from './helpers/render';
import type {Cluster, MapNode} from '../src/native/engine';

beforeEach(() => mockMap.mockReset());

function node(label: string, size: number): MapNode {
  const cluster: Cluster = {
    label,
    keywords: [label],
    summary: label,
    members: Array.from({length: size}, (_unused, i) =>
      makeDigest({id: `${label}-${i}`, text: label}),
    ),
  };
  return {cluster, x: 0.5, y: 0.5, radius: 0.1};
}

async function render(onOpenCluster = jest.fn()) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <KnowledgeMap onOpenCluster={onOpenCluster} />,
    );
  });
  return renderer!;
}

test('shows a building message before the map arrives', async () => {
  let resolve: (value: MapNode[]) => void = () => {};
  mockMap.mockReturnValue(new Promise<MapNode[]>(r => (resolve = r)));
  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('Building the map');
  await act(async () => resolve([]));
});

test('shows an empty message when there are no themes', async () => {
  mockMap.mockResolvedValue([]);
  expect(textOf((await render()).toJSON())).toContain('No themes yet');
});

test('draws a node per theme and opens one on tap', async () => {
  mockMap.mockResolvedValue([node('deep work', 3), node('gardening', 2)]);
  const onOpenCluster = jest.fn();
  const renderer = await render(onOpenCluster);

  const content = textOf(renderer.toJSON());
  expect(content).toContain('deep work');
  expect(content).toContain('gardening');

  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-cluster-0'}).props.onPress();
  });
  expect(onOpenCluster).toHaveBeenCalledWith(
    expect.objectContaining({label: 'deep work'}),
  );
});

test('spreads the nodes across the measured canvas on layout', async () => {
  mockMap.mockResolvedValue([node('deep work', 3)]);
  const renderer = await render();

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-map'})
      .props.onLayout({nativeEvent: {layout: {width: 1000, height: 1400}}});
  });

  const pressable = renderer.root.findByProps({
    testID: 'superdigest-cluster-0',
  });
  const style = Object.assign(
    {},
    ...(Array.isArray(pressable.props.style)
      ? pressable.props.style
      : [pressable.props.style]),
  );
  // Centre node (x=y=0.5) on a 1000x1400 canvas, diameter 0.1*1800=180.
  expect(style.left).toBe(500 - 90);
  expect(style.top).toBe(700 - 90);
});

test('a theme with no label falls back to a generic name', async () => {
  mockMap.mockResolvedValue([node('', 1)]);
  expect(textOf((await render()).toJSON())).toContain('Theme');
});

test('ignores a map that arrives after it is closed', async () => {
  let resolve: (value: MapNode[]) => void = () => {};
  mockMap.mockReturnValue(new Promise<MapNode[]>(r => (resolve = r)));
  const renderer = await render();
  await act(async () => {
    renderer.unmount();
  });
  await act(async () => resolve([node('late', 1)]));
});
