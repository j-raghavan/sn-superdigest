jest.mock('../src/native/engine', () => ({engine: {}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeTimeline from '../src/ui/KnowledgeTimeline';
import {makeDigest, textOf} from './helpers/render';
import type {Theme} from '../src/native/engine';

const mockOpen = jest.fn();

beforeEach(() => {
  mockOpen.mockReset();
});

function theme(label: string, times: number[]): Theme {
  return {
    label,
    keywords: [label],
    summary: label,
    members: times.map((createdAt, i) =>
      makeDigest({id: `${label}-${i}`, createdAt}),
    ),
    signature: label,
    pinned: false,
    merged: false,
  };
}

async function render(themes: Theme[]) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <KnowledgeTimeline themes={themes} onOpenTheme={mockOpen} />,
    );
  });
  return renderer!;
}

const year = (y: number) => new Date(y, 5, 1).getTime();

test('charts each theme across a shared year axis, newest first', async () => {
  const themes = [
    theme('old', [year(2020), year(2021)]),
    theme('recent', [year(2024), year(2025)]),
  ];
  const renderer = await render(themes);
  const text = textOf(renderer.toJSON());

  // The axis spans the whole collection.
  expect(text).toContain('2020');
  expect(text).toContain('2025');

  // Both themes are charted, and both bars render.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-timeline-0'}),
  ).not.toHaveLength(0);
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-timeline-1'}),
  ).not.toHaveLength(0);
});

test('tapping a theme opens it by its original index', async () => {
  const themes = [
    theme('old', [year(2020)]),
    theme('recent', [year(2025)]),
  ];
  const renderer = await render(themes);
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-timeline-1'})
      .props.onPress();
  });
  expect(mockOpen).toHaveBeenCalledWith(1);
});

test('a single-moment collection still charts without dividing by zero', async () => {
  const renderer = await render([theme('only', [year(2023)])]);
  expect(textOf(renderer.toJSON())).toContain('2023');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-timeline-0'}),
  ).not.toHaveLength(0);
});

test('themes with no members are skipped, and an empty chart says so', async () => {
  const renderer = await render([theme('empty', [])]);
  expect(textOf(renderer.toJSON())).toContain('No themes to chart yet');
});

test('an unlabelled theme falls back to a generic name', async () => {
  const renderer = await render([theme('', [year(2023)])]);
  expect(textOf(renderer.toJSON())).toContain('Theme');
});
