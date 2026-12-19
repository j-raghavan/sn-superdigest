import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Progress} from '../src/native/engine';
import LoadingOverlay, {QUOTES} from '../src/ui/LoadingOverlay';

async function render(props?: {
  message?: string;
  quote?: string;
  progress?: Progress;
}) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<LoadingOverlay {...props} />);
  });
  return renderer!;
}

function barWidth(renderer: ReactTestRenderer.ReactTestRenderer): string {
  const style = renderer.root.findByProps({
    testID: 'superdigest-loading-bar',
  }).props.style;
  const flat = Array.isArray(style) ? Object.assign({}, ...style) : style;
  return flat.width;
}

function has(
  renderer: ReactTestRenderer.ReactTestRenderer,
  testID: string,
): boolean {
  return renderer.root.findAllByProps({testID}).length > 0;
}

function textOf(
  renderer: ReactTestRenderer.ReactTestRenderer,
  testID: string,
): string {
  const children = renderer.root.findByProps({testID}).props.children;
  return Array.isArray(children) ? children.join('') : String(children);
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('shows the default message with trailing dots', async () => {
  const renderer = await render();
  expect(textOf(renderer, 'superdigest-loading-message')).toBe(
    'Organizing your digests...',
  );
});

test('shows a custom message when given one', async () => {
  const renderer = await render({message: 'Reading your collection'});
  expect(textOf(renderer, 'superdigest-loading-message')).toBe(
    'Reading your collection...',
  );
});

test('holds the quote it is given', async () => {
  const renderer = await render({quote: 'a fixed line'});
  expect(textOf(renderer, 'superdigest-loading-quote')).toBe('a fixed line');
});

test('picks the first quote when random is at the low end', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  const renderer = await render();
  expect(textOf(renderer, 'superdigest-loading-quote')).toBe(QUOTES[0]);
});

test('picks the last quote when random is near one', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0.999);
  const renderer = await render();
  expect(textOf(renderer, 'superdigest-loading-quote')).toBe(
    QUOTES[QUOTES.length - 1],
  );
});

test('names the stage and shows a grouped count when progress has a total', async () => {
  const renderer = await render({
    progress: {phase: 'CLUSTERING', done: 2500, total: 10000},
  });
  expect(textOf(renderer, 'superdigest-loading-message')).toBe(
    'Finding themes...',
  );
  expect(textOf(renderer, 'superdigest-loading-progress')).toBe(
    '2,500 of 10,000',
  );
  expect(barWidth(renderer)).toBe('25%');
});

test('fills the bar fully when done equals total', async () => {
  const renderer = await render({
    progress: {phase: 'LABELING', done: 8, total: 8},
  });
  expect(textOf(renderer, 'superdigest-loading-message')).toBe(
    'Naming themes...',
  );
  expect(barWidth(renderer)).toBe('100%');
});

test('names a countless stage without a bar or count', async () => {
  const renderer = await render({
    progress: {phase: 'READING', done: 0, total: 0},
  });
  expect(textOf(renderer, 'superdigest-loading-message')).toBe(
    'Reading your digests...',
  );
  expect(has(renderer, 'superdigest-loading-progress')).toBe(false);
  expect(has(renderer, 'superdigest-loading-bar')).toBe(false);
});
