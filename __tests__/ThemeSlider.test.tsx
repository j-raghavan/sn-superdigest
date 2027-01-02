import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ThemeSlider from '../src/ui/ThemeSlider';
import {textOf} from './helpers/render';

const mockChange = jest.fn();

beforeEach(() => {
  mockChange.mockReset();
});

// Ten stops (3 to 12) on a track sized so each stop is 10pt apart.
async function render(value: number, total = 12) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <ThemeSlider value={value} total={total} onChange={mockChange} />,
    );
  });
  return renderer!;
}

function fire(
  renderer: ReactTestRenderer.ReactTestRenderer,
  handler: string,
  nativeEvent: object = {},
) {
  return act(async () => {
    renderer.root.findByProps({testID: 'superdigest-theme-slider'}).props[handler]({nativeEvent});
  });
}

// The track starts 200pt into the page. Once a drag is under way, locationX is
// whatever Android measured it from, so it is fed as nonsense here.
const LEFT = 200;
const landAt = (x: number) => ({locationX: x, pageX: LEFT + x});
const dragTo = (x: number) => ({locationX: 1, pageX: LEFT + x});

const size = {layout: {width: 114, height: 48}};

test('is hidden when there are no more themes than the minimum', async () => {
  expect((await render(3, 3)).toJSON()).toBeNull();
  expect((await render(0, 0)).toJSON()).toBeNull();
});

test('previews the count while dragging and reports once, on release', async () => {
  const renderer = await render(12);
  await fire(renderer, 'onLayout', size);
  const track = renderer.root.findByProps({testID: 'superdigest-theme-slider'});
  expect(track.props.onStartShouldSetResponder()).toBe(true);

  await fire(renderer, 'onResponderGrant', landAt(82));
  expect(textOf(renderer.toJSON())).toContain('Themes shown: 10 of 12');
  await fire(renderer, 'onResponderMove', dragTo(33));
  expect(textOf(renderer.toJSON())).toContain('Themes shown: 5 of 12');
  expect(mockChange).not.toHaveBeenCalled();

  await fire(renderer, 'onResponderRelease', dragTo(33));
  expect(mockChange.mock.calls).toEqual([[5]]);
});

test('clamps a drag past either end', async () => {
  const renderer = await render(6);
  await fire(renderer, 'onLayout', size);
  await fire(renderer, 'onResponderGrant', landAt(42));
  await fire(renderer, 'onResponderRelease', dragTo(-50));
  await fire(renderer, 'onResponderRelease', dragTo(900));
  expect(mockChange.mock.calls).toEqual([[3], [12]]);
});

test('an interrupted drag or an unchanged release reports nothing', async () => {
  const renderer = await render(6);
  await fire(renderer, 'onLayout', size);
  await fire(renderer, 'onResponderGrant', landAt(82));
  await fire(renderer, 'onResponderTerminate');
  expect(textOf(renderer.toJSON())).toContain('Themes shown: 6 of 12');
  await fire(renderer, 'onResponderRelease', dragTo(42));
  expect(mockChange).not.toHaveBeenCalled();
});

test('steps by one through accessibility actions', async () => {
  const renderer = await render(6);
  await fire(renderer, 'onAccessibilityAction', {actionName: 'increment'});
  await fire(renderer, 'onAccessibilityAction', {actionName: 'decrement'});
  expect(mockChange.mock.calls).toEqual([[7], [5]]);
});

test('the buttons step by one and stop at either end', async () => {
  const press = async (value: number, testID: string) => {
    const renderer = await render(value);
    const button = renderer.root.findByProps({testID});
    if (!button.props.disabled) {
      await act(async () => button.props.onPress());
    }
    return button.props.disabled;
  };
  expect(await press(6, 'superdigest-theme-slider-less')).toBe(false);
  expect(await press(6, 'superdigest-theme-slider-more')).toBe(false);
  expect(mockChange.mock.calls).toEqual([[5], [7]]);

  expect(await press(3, 'superdigest-theme-slider-less')).toBe(true);
  expect(await press(12, 'superdigest-theme-slider-more')).toBe(true);
  expect(mockChange).toHaveBeenCalledTimes(2);
});
