import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import LoadingOverlay, {QUOTES} from '../src/ui/LoadingOverlay';

async function render(props?: {message?: string; quote?: string}) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<LoadingOverlay {...props} />);
  });
  return renderer!;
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
