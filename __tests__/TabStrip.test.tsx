import React from 'react';
import {View} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import TabStrip from '../src/ui/TabStrip';
import {textOf} from './helpers/render';

function tabBodyHeight(renderer: ReactTestRenderer.ReactTestRenderer, key: string): number {
  const pressable = renderer.root.findByProps({testID: `superdigest-tab-${key}`});
  const body = pressable.findAllByType(View).find(view => Array.isArray(view.props.style))!;
  const flat = Object.assign({}, ...(body.props.style as object[])) as {height: number};
  return flat.height;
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

test('auto-expands the selected flap to fill the measured column', () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <TabStrip
        tabs={[
          {key: 'all', label: 'All', count: 3},
          {key: 'trends', label: 'Trends', count: 8},
          {key: 'map', label: 'Map'},
        ]}
        selectedKey="all"
        onSelect={jest.fn()}
      />,
    );
  });

  // Before the column is measured, every flap is compact.
  expect(tabBodyHeight(renderer!, 'all')).toBe(58);

  const measure = () =>
    act(() => {
      renderer.root
        .findByProps({testID: 'superdigest-tabs'})
        .props.onLayout({nativeEvent: {layout: {width: 150, height: 600}}});
    });
  measure();
  measure(); // the same height again is a no-op

  // The selected flap grows to absorb the leftover height; the rest stay compact.
  expect(tabBodyHeight(renderer!, 'all')).toBeGreaterThan(58);
  expect(tabBodyHeight(renderer!, 'trends')).toBe(58);
  expect(tabBodyHeight(renderer!, 'map')).toBe(58);
});
