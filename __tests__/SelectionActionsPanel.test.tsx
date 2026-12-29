import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import SelectionActionsPanel from '../src/ui/SelectionActionsPanel';
import type {Theme} from '../src/native/engine';
import {textOf} from './helpers/render';

const onAddKeyword = jest.fn();
const onAddToTheme = jest.fn();
const onCreateThemeWith = jest.fn();
const onRemove = jest.fn();
const onClose = jest.fn();

beforeEach(() => {
  [onAddKeyword, onAddToTheme, onCreateThemeWith, onRemove, onClose].forEach(m =>
    m.mockReset(),
  );
});

function theme(partial: Partial<Theme> & {signature: string}): Theme {
  return {
    label: 'Reading list',
    keywords: [],
    summary: '',
    members: [],
    pinned: false,
    merged: false,
    custom: true,
    query: '',
    excludedIds: [],
    ...partial,
  };
}

function render(count: number, customThemes: Theme[]) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <SelectionActionsPanel
        count={count}
        customThemes={customThemes}
        onAddKeyword={onAddKeyword}
        onAddToTheme={onAddToTheme}
        onCreateThemeWith={onCreateThemeWith}
        onRemove={onRemove}
        onClose={onClose}
      />,
    );
  });
  return renderer!;
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  act(() => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test('the title counts the selection and pluralizes', () => {
  expect(textOf(render(2, []).toJSON())).toContain('2 digests selected');
  expect(textOf(render(1, []).toJSON())).toContain('1 digest selected');
});

test('offers only manual themes, not saved-search ones', () => {
  const renderer = render(2, [
    theme({signature: 'custom-1', label: 'Keepers'}),
    theme({signature: 'custom-2', label: 'Gardening', query: 'garden'}),
  ]);
  expect(
    renderer.root.findAllByProps({
      testID: 'superdigest-selection-theme-custom-1',
    }),
  ).not.toHaveLength(0);
  expect(
    renderer.root.findAllByProps({
      testID: 'superdigest-selection-theme-custom-2',
    }),
  ).toHaveLength(0);
});

test('a nameless theme falls back to the "Theme" label', () => {
  const renderer = render(2, [theme({signature: 'custom-1', label: ''})]);
  expect(textOf(renderer.toJSON())).toContain('Theme');
});

test('tapping a theme files the whole selection into it', () => {
  const renderer = render(2, [theme({signature: 'custom-1'})]);
  tap(renderer, 'superdigest-selection-theme-custom-1');
  expect(onAddToTheme).toHaveBeenCalledWith('custom-1');
});

test('adding a keyword applies it to the selection', () => {
  const renderer = render(2, []);
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-selection-keyword-input'})
      .props.onChangeText('focus');
  });
  tap(renderer, 'superdigest-selection-keyword-add');
  expect(onAddKeyword).toHaveBeenCalledWith('focus');
});

test('a new theme is created from the selection, ignoring a blank name', () => {
  const renderer = render(2, []);
  tap(renderer, 'superdigest-selection-theme-new');
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-selection-theme-new-name'})
      .props.onChangeText('  Keepers  ');
  });
  tap(renderer, 'superdigest-selection-theme-new-save');
  expect(onCreateThemeWith).toHaveBeenCalledWith('Keepers');

  // A blank name adds nothing and just closes the box.
  tap(render(2, []), 'superdigest-selection-theme-new');
});

test('a blank new-theme name is ignored', () => {
  const renderer = render(2, []);
  tap(renderer, 'superdigest-selection-theme-new');
  act(() => {
    renderer.root
      .findByProps({testID: 'superdigest-selection-theme-new-name'})
      .props.onChangeText('   ');
  });
  tap(renderer, 'superdigest-selection-theme-new-save');
  expect(onCreateThemeWith).not.toHaveBeenCalled();
});

test('Remove, Done and the backdrop each report their action', () => {
  const renderer = render(2, []);
  tap(renderer, 'superdigest-selection-remove');
  expect(onRemove).toHaveBeenCalled();
  tap(renderer, 'superdigest-selection-done');
  tap(renderer, 'superdigest-selection-backdrop');
  expect(onClose).toHaveBeenCalledTimes(2);
});
