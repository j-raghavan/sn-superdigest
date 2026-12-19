const mockRelated = jest.fn();

jest.mock('../src/native/engine', () => ({
  engine: {related: (digest: unknown, limit: number) => mockRelated(digest, limit)},
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import DigestDetail from '../src/ui/DigestDetail';
import {makeDigest, textOf} from './helpers/render';
import type {Neighbour} from '../src/native/engine';

beforeEach(() => {
  mockRelated.mockReset().mockResolvedValue([]);
});

function neighbour(id: string, text: string): Neighbour {
  return {
    digest: makeDigest({id, text}),
    similarity: 0.6,
    sharedTerms: ['deep'],
    approved: false,
  };
}

async function render(props: Partial<React.ComponentProps<typeof DigestDetail>>) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <DigestDetail
        digest={props.digest!}
        onClose={props.onClose ?? jest.fn()}
        onRelated={props.onRelated ?? jest.fn()}
        onOpenSource={props.onOpenSource ?? jest.fn()}
        onOpenDigest={props.onOpenDigest ?? jest.fn()}
      />,
    );
  });
  return renderer!;
}

test('shows a title, the excerpt, annotations and source', async () => {
  const digest = makeDigest({
    id: '1',
    text: 'deep work is valuable',
    comment: 'my note',
    documentName: 'Book',
    page: '17',
  });
  const renderer = await render({digest});
  const content = textOf(renderer.toJSON());
  expect(content).toContain('deep work is valuable');
  expect(content).toContain('my note');
  expect(content).toContain('Book · p.17');
  expect(content).toContain('Open source');
  expect(content).toContain('Explore connections');
  // The binder ring spine stays present, so the reading view keeps the binder.
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-rings'}),
  ).not.toHaveLength(0);
});

test('shows a placeholder when there are no annotations', async () => {
  const digest = makeDigest({id: '1', text: 'x', comment: '   '});
  expect(textOf((await render({digest})).toJSON())).toContain('No annotations');
});

test('lists the top related ideas inline and follows one when tapped', async () => {
  const digest = makeDigest({id: '1', text: 'deep work', type: 'NOTE', documentName: 'A'});
  // One with a reason, one with none (different document and category, no terms).
  const noReason: Neighbour = {
    digest: makeDigest({id: '3', text: 'an unrelated passage', type: 'DOCUMENT', documentName: 'B'}),
    similarity: 0.3,
    sharedTerms: [],
    approved: false,
  };
  mockRelated.mockResolvedValue([neighbour('2', 'deep focus'), noReason]);
  const onOpenDigest = jest.fn();

  const renderer = await render({digest, onOpenDigest});

  expect(mockRelated).toHaveBeenCalledWith(digest, 3);
  const content = textOf(renderer.toJSON());
  expect(content).toContain('deep focus');
  expect(content).toContain('Shares deep');
  expect(content).toContain('an unrelated passage');

  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-detail-related-2'})
      .props.onPress();
  });
  expect(onOpenDigest).toHaveBeenCalledWith(
    expect.objectContaining({id: '2'}),
  );
});

test('ignores related results that resolve after unmount', async () => {
  const digest = makeDigest({id: '1', text: 'x'});
  let resolve: (value: Neighbour[]) => void = () => {};
  mockRelated.mockReturnValue(new Promise<Neighbour[]>(r => (resolve = r)));
  const renderer = await render({digest});

  await act(async () => {
    renderer.unmount();
  });
  // Resolving after unmount must not try to set state (no throw).
  await act(async () => {
    resolve([neighbour('2', 'late')]);
  });
});

test('shows a placeholder when there are no related ideas', async () => {
  const digest = makeDigest({id: '1', text: 'x'});
  mockRelated.mockResolvedValue([]);
  expect(textOf((await render({digest})).toJSON())).toContain(
    'No related digests yet',
  );
});

test('the controls fire their callbacks', async () => {
  const digest = makeDigest({id: '1', text: 'x'});
  const onClose = jest.fn();
  const onRelated = jest.fn();
  const onOpenSource = jest.fn();
  const renderer = await render({digest, onClose, onRelated, onOpenSource});

  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-detail-back'}).props.onPress();
    renderer.root.findByProps({testID: 'superdigest-see-related'}).props.onPress();
    renderer.root.findByProps({testID: 'superdigest-open-source'}).props.onPress();
  });

  expect(onClose).toHaveBeenCalled();
  expect(onRelated).toHaveBeenCalledWith(digest);
  expect(onOpenSource).toHaveBeenCalledWith(digest);
});
