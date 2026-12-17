const mockRelated = jest.fn();

jest.mock('../src/native/engine', () => ({
  engine: {related: (digest: unknown) => mockRelated(digest)},
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import RelatedPanel from '../src/ui/RelatedPanel';
import {makeDigest, textOf} from './helpers/render';
import type {Neighbour} from '../src/native/engine';

beforeEach(() => mockRelated.mockReset());

const base = makeDigest({id: 'base', text: 'deep work', documentName: 'Book', type: 'DOCUMENT'});

async function render(props: Partial<React.ComponentProps<typeof RelatedPanel>> = {}) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <RelatedPanel
        digest={base}
        onClose={props.onClose ?? jest.fn()}
        onJump={props.onJump ?? jest.fn()}
      />,
    );
  });
  return renderer!;
}

test('shows a loading message before the neighbours arrive', async () => {
  let resolve: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValue(new Promise<Neighbour[]>(r => (resolve = r)));

  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('Finding related digests');

  await act(async () => {
    resolve([]);
  });
});

test('lists neighbours with their reason and a jump back to the source', async () => {
  const neighbour: Neighbour = {
    digest: makeDigest({
      id: 'n1',
      text: 'deep focus',
      documentName: 'Paper',
      type: 'DOCUMENT',
      page: '9',
    }),
    similarity: 0.8,
    sharedTerms: ['deep'],
  };
  mockRelated.mockResolvedValue([neighbour]);

  const content = textOf((await render()).toJSON());
  expect(content).toContain('deep focus');
  expect(content).toContain('Shares deep');
  expect(content).toContain('Same category');
  expect(content).toContain('Jump to Paper · p.9');
});

test('a neighbour with no shared reason still lists with a jump back', async () => {
  const neighbour: Neighbour = {
    digest: makeDigest({
      id: 'n2',
      text: 'an unrelated topic',
      documentName: 'Zed',
      type: 'MANUAL',
    }),
    similarity: 0.2,
    sharedTerms: [],
  };
  mockRelated.mockResolvedValue([neighbour]);

  const content = textOf((await render()).toJSON());
  expect(content).toContain('an unrelated topic');
  expect(content).toContain('Jump to Zed');
});

test('ignores a result that arrives after the panel is closed', async () => {
  let resolve: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValue(new Promise<Neighbour[]>(r => (resolve = r)));

  const renderer = await render();
  await act(async () => {
    renderer.unmount();
  });
  // Resolving after unmount must not touch state; the active guard drops it.
  await act(async () => {
    resolve([
      {
        digest: makeDigest({id: 'late', text: 'late'}),
        similarity: 0.5,
        sharedTerms: [],
      },
    ]);
  });
});

test('shows an empty message when there are no neighbours', async () => {
  mockRelated.mockResolvedValue([]);
  expect(textOf((await render()).toJSON())).toContain('No related digests');
});

test('the back control closes the panel', async () => {
  mockRelated.mockResolvedValue([]);
  const onClose = jest.fn();
  const renderer = await render({onClose});
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-related-back'}).props.onPress();
  });
  expect(onClose).toHaveBeenCalled();
});

test('jumping to a neighbour calls onJump with that digest', async () => {
  const neighbour: Neighbour = {
    digest: makeDigest({id: 'n1', text: 'deep focus'}),
    similarity: 0.8,
    sharedTerms: ['deep'],
  };
  mockRelated.mockResolvedValue([neighbour]);
  const onJump = jest.fn();
  const renderer = await render({onJump});
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-jump-n1'}).props.onPress();
  });
  expect(onJump).toHaveBeenCalledWith(neighbour.digest);
});
