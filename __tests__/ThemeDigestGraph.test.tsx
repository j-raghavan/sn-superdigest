const mockRelated = jest.fn();

jest.mock('../src/native/engine', () => ({
  engine: {related: (...args: unknown[]) => mockRelated(...args)},
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ThemeDigestGraph from '../src/ui/ThemeDigestGraph';
import {makeDigest, textOf} from './helpers/render';
import type {Neighbour, Theme} from '../src/native/engine';

const onBack = jest.fn();
const onOpenTab = jest.fn();

beforeEach(() => {
  mockRelated.mockReset();
  mockRelated.mockResolvedValue([]);
  onBack.mockReset();
  onOpenTab.mockReset();
});

function theme(label: string, ids: string[]): Theme {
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

function neighbour(id: string, approved: boolean): Neighbour {
  return {digest: makeDigest({id, text: `passage ${id}`}), similarity: 0.6, sharedTerms: ['x'], approved};
}

async function render(t: Theme) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <ThemeDigestGraph theme={t} onBack={onBack} onOpenTab={onOpenTab} />,
    );
  });
  return renderer!;
}

function measure(renderer: ReactTestRenderer.ReactTestRenderer, w: number, h: number) {
  return act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-digestgraph-surface'})
      .props.onLayout({nativeEvent: {layout: {width: w, height: h}}});
  });
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test('an empty theme says it has no passages', async () => {
  const renderer = await render(theme('Empty', []));
  await measure(renderer, 700, 700);
  expect(textOf(renderer.toJSON())).toContain('No passages in this theme');
});

test('prompts to tap a passage before anything is selected', async () => {
  const renderer = await render(theme('AI', ['a', 'b']));
  await measure(renderer, 700, 700);
  expect(textOf(renderer.toJSON())).toContain('Tap a passage to trace its connections');
  expect(renderer.root.findByProps({testID: 'superdigest-digestgraph-node-0'})).toBeTruthy();
});

test('selecting a passage highlights in-theme links and counts the rest', async () => {
  mockRelated.mockResolvedValue([
    neighbour('b', true), // in theme, confirmed
    neighbour('c', false), // in theme, suggested
    neighbour('z', true), // outside the shown theme
  ]);
  const renderer = await render(theme('AI', ['a', 'b', 'c']));
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-digestgraph-node-0');
  const content = textOf(renderer.toJSON());
  expect(content).toContain('passage a');
  expect(content).toContain('2 in this theme');
  expect(content).toContain('1 connected elsewhere');
});

test('a passage whose links are all in view shows no "elsewhere"', async () => {
  mockRelated.mockResolvedValue([neighbour('b', true)]);
  const renderer = await render(theme('AI', ['a', 'b']));
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-digestgraph-node-0');
  const content = textOf(renderer.toJSON());
  expect(content).toContain('1 in this theme');
  expect(content).not.toContain('connected elsewhere');
});

test('caps the nodes shown and says how many are hidden', async () => {
  const ids = Array.from({length: 25}, (_, i) => `d${i}`);
  const renderer = await render(theme('Big', ids));
  await measure(renderer, 900, 900);

  expect(textOf(renderer.toJSON())).toContain('Showing 18 of 25 passages');
  expect(renderer.root.findAllByProps({testID: 'superdigest-digestgraph-node-18'})).toHaveLength(0);
  expect(renderer.root.findByProps({testID: 'superdigest-digestgraph-node-17'})).toBeTruthy();
});

test('back and open-tab controls fire their callbacks', async () => {
  const renderer = await render(theme('AI', ['a']));
  await measure(renderer, 700, 700);
  await measure(renderer, 700, 700); // a repeat of the same size must not churn
  await tap(renderer, 'superdigest-digestgraph-back');
  await tap(renderer, 'superdigest-digestgraph-opentab');
  expect(onBack).toHaveBeenCalled();
  expect(onOpenTab).toHaveBeenCalled();
});

test('falls back to generic labels for an unlabelled theme and empty passage', async () => {
  const t = theme('', ['a']);
  t.members[0] = makeDigest({id: 'a', text: ''});
  const renderer = await render(t);
  await measure(renderer, 700, 700);
  // Select the empty passage so the caption also exercises its fallback label.
  await tap(renderer, 'superdigest-digestgraph-node-0');
  const content = textOf(renderer.toJSON());
  expect(content).toContain('Theme');
  expect(content).toContain('Passage');
});

test('ignores a stale related result when the selection has moved on', async () => {
  let resolveFirst: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValueOnce(new Promise<Neighbour[]>(r => (resolveFirst = r)));
  mockRelated.mockResolvedValueOnce([neighbour('a', true)]);

  const renderer = await render(theme('AI', ['a', 'b']));
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-digestgraph-node-0'); // select a (pending)
  await tap(renderer, 'superdigest-digestgraph-node-1'); // select b (resolves to a-link)

  // The first (stale) result lands after the selection moved to b: it is dropped.
  await act(async () => {
    resolveFirst([neighbour('b', true)]);
  });
  const content = textOf(renderer.toJSON());
  expect(content).toContain('passage b');
  expect(content).toContain('1 in this theme');
});

test('ignores a related result that lands after unmount', async () => {
  let resolve: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValue(new Promise<Neighbour[]>(r => (resolve = r)));
  const renderer = await render(theme('AI', ['a', 'b']));
  await measure(renderer, 700, 700);

  await tap(renderer, 'superdigest-digestgraph-node-0');
  await act(async () => {
    renderer.unmount();
  });
  await act(async () => {
    resolve([neighbour('b', true)]);
  });
});
