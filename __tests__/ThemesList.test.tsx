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
    custom: false,
    query: '',
    excludedIds: [],
    keywords: ['focus'],
    summary: 'deep work is valuable',
    members: [makeDigest({id: '1'})],
    ...overrides,
  };
}

function render(themes: Theme[], onOpen = jest.fn(), onCreate = jest.fn()) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <ThemesList themes={themes} onOpen={onOpen} onCreate={onCreate} />,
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

test('marks a custom theme as custom', () => {
  const renderer = render([
    theme({label: 'My theme', signature: 'custom-1', custom: true}),
  ]);
  expect(textOf(renderer.toJSON())).toContain('Custom');
});

test('creates a theme from the name field, and cancel abandons it', () => {
  const onCreate = jest.fn();
  const renderer = render([theme({label: 'Focus'})], jest.fn(), onCreate);

  // Reveal the name field, type a name, and create.
  act(() => {
    renderer.root.findByProps({testID: 'superdigest-theme-new'}).props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-new-name'})
      .props.onChangeText('  Reading list  ');
  });
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-new-save'})
      .props.onPress();
  });
  // The name is trimmed, and the field closes back to the button.
  expect(onCreate).toHaveBeenCalledWith('Reading list');
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-new-name'}),
  ).toHaveLength(0);

  // A blank name does not create a theme.
  act(() => {
    renderer.root.findByProps({testID: 'superdigest-theme-new'}).props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-new-save'})
      .props.onPress();
  });
  expect(onCreate).toHaveBeenCalledTimes(1);

  // Cancel abandons the field.
  act(() => {
    renderer.root.findByProps({testID: 'superdigest-theme-new'}).props.onPress();
  });
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-theme-new-cancel'})
      .props.onPress();
  });
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-theme-new-name'}),
  ).toHaveLength(0);
});

test('a saved-search theme is marked "Saved search", a manual one "Custom"', async () => {
  const renderer = render([
    theme({label: 'My theme', signature: 'custom-1', custom: true, query: ''}),
    theme({
      label: 'Gardens',
      signature: 'custom-s',
      custom: true,
      query: 'gardening',
      excludedIds: [],
    }),
  ]);
  const content = textOf(renderer.toJSON());
  expect(content).toContain('Custom');
  expect(content).toContain('Saved search');
});
