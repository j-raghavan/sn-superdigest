import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ThemesList from '../src/ui/ThemesList';
import {Theme} from '../src/native/engine';
import {makeDigest, textOf} from './helpers/render';

function theme(overrides: Partial<Theme>): Theme {
  return {
    label: 'Focus',
    signature: 'sig-focus',
    pinned: false,
    merged: false,
    keywords: ['focus'],
    summary: 'deep work is valuable',
    members: [makeDigest({id: '1'})],
    ...overrides,
  };
}

function render(themes: Theme[], onOpen = jest.fn()) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <ThemesList themes={themes} onOpen={onOpen} />,
    );
  });
  return renderer!;
}

test('lists each theme with its count and snippet, marking pinned ones', () => {
  const renderer = render([
    theme({
      label: 'Focus',
      summary: 'deep work is valuable',
      members: [makeDigest({id: '1'}), makeDigest({id: '2'})],
    }),
    theme({
      label: '',
      signature: 'sig-garden',
      summary: '',
      pinned: true,
      keywords: ['garden'],
      members: [makeDigest({id: '3'})],
    }),
  ]);

  const content = textOf(renderer.toJSON());
  expect(content).toContain('Focus');
  expect(content).toContain('deep work is valuable');
  expect(content).toContain('2 digests');
  // An empty label falls back to "Theme"; a pinned theme is marked.
  expect(content).toContain('Theme');
  expect(content).toContain('Pinned');
});

test('opens the tapped theme by its original index', () => {
  const onOpen = jest.fn();
  const renderer = render(
    [theme({label: 'Focus'}), theme({label: 'Garden', signature: 'sig-g'})],
    onOpen,
  );

  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-row-1'})
      .props.onPress();
  });
  expect(onOpen).toHaveBeenCalledWith(1);
});

test('filters by label or keyword and clears back to the full list', () => {
  const renderer = render([
    theme({label: 'Focus', keywords: ['focus']}),
    theme({label: 'Garden', signature: 'sig-g', keywords: ['soil']}),
  ]);

  // Filter by a keyword that only the second theme carries.
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-filter'})
      .props.onChangeText('soil');
  });
  let content = textOf(renderer.toJSON());
  expect(content).toContain('Garden');
  expect(content).not.toContain('Focus');

  // Clearing restores every theme.
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-filter-clear'})
      .props.onPress();
  });
  content = textOf(renderer.toJSON());
  expect(content).toContain('Focus');
  expect(content).toContain('Garden');
});

test('says so when nothing matches the filter', () => {
  const renderer = render([theme({label: 'Focus'})]);

  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-filter'})
      .props.onChangeText('nothing-matches-this');
  });
  expect(textOf(renderer.toJSON())).toContain('No themes match');
  // The list is gone while nothing matches.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-themes'}),
  ).toHaveLength(0);
});
