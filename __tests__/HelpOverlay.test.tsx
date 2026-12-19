jest.mock('../src/native/engine', () => ({engine: {}}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import HelpOverlay, {HELP_PAGES} from '../src/ui/HelpOverlay';
import {textOf} from './helpers/render';

const mockClose = jest.fn();

beforeEach(() => {
  mockClose.mockReset();
});

async function render() {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HelpOverlay onClose={mockClose} />);
  });
  return renderer!;
}

function tap(renderer: ReactTestRenderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    renderer.root.findByProps({testID}).props.onPress();
  });
}

test('steps forward through every page, then Done closes it', async () => {
  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain(HELP_PAGES[0].title);
  // No Back on the first page.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-help-back'}),
  ).toHaveLength(0);

  for (let i = 1; i < HELP_PAGES.length; i++) {
    await tap(renderer, 'superdigest-help-next');
    expect(textOf(renderer.toJSON())).toContain(HELP_PAGES[i].title);
  }

  // The last page has Done, not Next.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-help-next'}),
  ).toHaveLength(0);
  await tap(renderer, 'superdigest-help-done');
  expect(mockClose).toHaveBeenCalled();
});

test('Back returns to the previous page', async () => {
  const renderer = await render();
  await tap(renderer, 'superdigest-help-next');
  expect(textOf(renderer.toJSON())).toContain(HELP_PAGES[1].title);
  await tap(renderer, 'superdigest-help-back');
  expect(textOf(renderer.toJSON())).toContain(HELP_PAGES[0].title);
});

test('Skip closes it from an early page', async () => {
  const renderer = await render();
  await tap(renderer, 'superdigest-help-skip');
  expect(mockClose).toHaveBeenCalled();
});

test('tapping the scrim closes it', async () => {
  const renderer = await render();
  await tap(renderer, 'superdigest-help-scrim');
  expect(mockClose).toHaveBeenCalled();
});
