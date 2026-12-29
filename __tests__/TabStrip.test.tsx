import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import TabStrip from '../src/ui/TabStrip';
import {textOf} from './helpers/render';

function tabStyle(renderer: ReactTestRenderer.ReactTestRenderer, key: string) {
  const pressable = renderer.root.findByProps({testID: `superdigest-tab-${key}`});
  return StyleSheet.flatten(pressable.props.style) as {backgroundColor: string};
}

test('shows a count only when the tab has one, and reports selection', () => {
  const onSelect = jest.fn();
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <TabStrip
        tabs={[
          {key: 'all', label: 'All', count: 3},
          {key: 'map', label: 'Map'},
        ]}
        selectedKey="all"
        onSelect={onSelect}
      />,
    );
  });

  const content = textOf(renderer!.toJSON());
  expect(content).toContain('All');
  expect(content).toContain('3');
  expect(content).toContain('Map');

  act(() => {
    renderer.root.findByProps({testID: 'superdigest-tab-map'}).props.onPress();
  });
  expect(onSelect).toHaveBeenCalledWith('map');
});

test('fills the selected tab dark and leaves the rest light', () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <TabStrip
        tabs={[
          {key: 'all', label: 'All', count: 3},
          {key: 'map', label: 'Map'},
        ]}
        selectedKey="all"
        onSelect={jest.fn()}
      />,
    );
  });

  expect(tabStyle(renderer!, 'all').backgroundColor).toBe('#000000'); // COLORS.ink
  expect(tabStyle(renderer!, 'map').backgroundColor).toBe('#ececec'); // COLORS.fill
});

test('sizes the label and count large enough to read on e-ink', () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <TabStrip
        tabs={[{key: 'all', label: 'All', count: 3}]}
        selectedKey="all"
        onSelect={jest.fn()}
      />,
    );
  });

  const texts = renderer!.root.findAllByType(Text);
  const label = texts.find(text => text.props.children === 'All');
  const count = texts.find(text => text.props.children === 3);
  expect(StyleSheet.flatten(label!.props.style).fontSize).toBe(18);
  expect(StyleSheet.flatten(count!.props.style).fontSize).toBe(16);
});

test('renders no flaps when there are no tabs', () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <TabStrip tabs={[]} selectedKey="" onSelect={jest.fn()} />,
    );
  });
  expect(renderer!.root.findByProps({testID: 'superdigest-tabs'})).toBeTruthy();
  expect(renderer!.root.findAllByProps({testID: 'superdigest-tab-all'})).toHaveLength(0);
});

test('runs each label vertically through the middle of its tab', () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <TabStrip
        tabs={[{key: 'all', label: 'All', count: 3}]}
        selectedKey="all"
        onSelect={jest.fn()}
      />,
    );
  });

  const rotated = renderer!.root.findAllByType(View).some(view => {
    const flat = StyleSheet.flatten(view.props.style) as {
      transform?: Array<{rotate?: string}>;
    };
    return flat.transform?.[0]?.rotate === '-90deg';
  });
  expect(rotated).toBe(true);
});
