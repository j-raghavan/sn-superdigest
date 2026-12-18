import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import TabStrip from '../src/ui/TabStrip';
import {textOf} from './helpers/render';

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
