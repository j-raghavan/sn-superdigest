jest.mock('../src/native/engine', () => ({engine: {}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KnowledgeTimeline, {axisTicks} from '../src/ui/KnowledgeTimeline';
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
    custom: false,
    query: '',
    excludedIds: [],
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

test('each capture is charted as its own dot', async () => {
  const renderer = await render([
    theme('bursts', [year(2022), year(2023), year(2024)]),
  ]);
  for (let i = 0; i < 3; i++) {
    expect(
      renderer.root.findAllByProps({testID: `superdigest-timeline-0-dot-${i}`}),
    ).not.toHaveLength(0);
  }
});

test('a collection whose span starts mid-month still charts', async () => {
  const renderer = await render([
    theme('mid', [new Date(2024, 2, 15).getTime(), new Date(2024, 5, 20).getTime()]),
  ]);
  // The first axis tick sits at the start of March, before the first capture,
  // and the chart renders without pushing it off the track.
  expect(textOf(renderer.toJSON())).toContain('Mar 2024');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-timeline-0-dot-0'}),
  ).not.toHaveLength(0);
});

describe('axisTicks', () => {
  const at = (y: number, m: number) => new Date(y, m, 1).getTime();

  test('marks years across a multi-year span', () => {
    const ticks = axisTicks(at(2020, 5), at(2025, 5));
    const labels = ticks.map(t => t.label);
    expect(labels).toContain('2020');
    expect(labels).toContain('2025');
    expect(labels.every(l => /^\d{4}$/.test(l))).toBe(true);
  });

  test('marks months across a short span', () => {
    const labels = axisTicks(at(2024, 0), at(2024, 4)).map(t => t.label);
    expect(labels).toEqual([
      'Jan 2024',
      'Feb 2024',
      'Mar 2024',
      'Apr 2024',
      'May 2024',
    ]);
  });

  test('falls back to a wide step for a very long span', () => {
    const labels = axisTicks(at(1900, 0), at(2000, 0)).map(t => t.label);
    expect(labels).toEqual(['1900', '1920', '1940', '1960', '1980', '2000']);
  });
});
