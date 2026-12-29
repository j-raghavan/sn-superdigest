const mockRelated = jest.fn();
const mockApprove = jest.fn();
const mockReject = jest.fn();
const mockSetType = jest.fn();

jest.mock('../src/native/engine', () => ({
  CONNECTION_TYPES: [
    'Related to',
    'Supports',
    'Contrasts with',
    'Extends',
    'Example of',
  ],
  engine: {
    related: (digest: unknown) => mockRelated(digest),
    approveLink: (a: string, b: string) => mockApprove(a, b),
    rejectLink: (a: string, b: string) => mockReject(a, b),
    setLinkType: (a: string, b: string, type: string) =>
      mockSetType(a, b, type),
  },
}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import RelatedPanel from '../src/ui/RelatedPanel';
import {flatStyle, makeDigest, textOf} from './helpers/render';
import type {Neighbour} from '../src/native/engine';

beforeEach(() => {
  mockRelated.mockReset();
  mockApprove.mockReset().mockResolvedValue(undefined);
  mockReject.mockReset().mockResolvedValue(undefined);
  mockSetType.mockReset().mockResolvedValue(undefined);
});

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
    approved: false,
  };
  mockRelated.mockResolvedValue([neighbour]);

  const content = textOf((await render()).toJSON());
  expect(content).toContain('deep focus');
  expect(content).toContain('Shares deep');
  expect(content).toContain('Same category');
  expect(content).toContain('Jump to Paper · p.9');
});

test('bolds the shared term inside the neighbour passage', async () => {
  const neighbour: Neighbour = {
    digest: makeDigest({id: 'n1', text: 'deep focus matters'}),
    similarity: 0.8,
    sharedTerms: ['deep'],
    approved: false,
  };
  mockRelated.mockResolvedValue([neighbour]);
  const renderer = await render();

  // The shared term is split into its own bold run; the rest of the passage is
  // an ordinary run. Without highlighting the passage would be one plain string.
  const bold = renderer.root.findAll(
    node =>
      String(node.type) === 'Text' &&
      node.props.children === 'deep' &&
      flatStyle(node.props.style).fontWeight === '700',
  );
  expect(bold).toHaveLength(1);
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
    approved: false,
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
        approved: false,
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
    approved: false,
  };
  mockRelated.mockResolvedValue([neighbour]);
  const onJump = jest.fn();
  const renderer = await render({onJump});
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-jump-n1'}).props.onPress();
  });
  expect(onJump).toHaveBeenCalledWith(neighbour.digest);
});

test('confirming a link approves it and refreshes', async () => {
  const unconfirmed: Neighbour = {
    digest: makeDigest({id: 'n1', text: 'deep focus'}),
    similarity: 0.8,
    sharedTerms: ['deep'],
    approved: false,
  };
  mockRelated.mockResolvedValueOnce([unconfirmed]);
  mockRelated.mockResolvedValueOnce([{...unconfirmed, approved: true}]);

  const renderer = await render();
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-approve-n1'}).props.onPress();
  });

  expect(mockApprove).toHaveBeenCalledWith('base', 'n1');
  expect(textOf(renderer.toJSON())).toContain('Confirmed');
});

test('dismissing a link rejects it and refreshes', async () => {
  const neighbour: Neighbour = {
    digest: makeDigest({id: 'n1', text: 'deep focus'}),
    similarity: 0.8,
    sharedTerms: ['deep'],
    approved: false,
  };
  mockRelated.mockResolvedValueOnce([neighbour]);
  mockRelated.mockResolvedValueOnce([]);

  const renderer = await render();
  await act(async () => {
    renderer.root.findByProps({testID: 'superdigest-reject-n1'}).props.onPress();
  });

  expect(mockReject).toHaveBeenCalledWith('base', 'n1');
  expect(textOf(renderer.toJSON())).toContain('No related digests');
});

test('a confirmed neighbour shows the confirmed marker, not a confirm button', async () => {
  mockRelated.mockResolvedValue([
    {
      digest: makeDigest({id: 'n1', text: 'deep focus'}),
      similarity: 0.8,
      sharedTerms: ['deep'],
      approved: true,
    },
  ]);
  const renderer = await render();
  expect(textOf(renderer.toJSON())).toContain('Confirmed');
  expect(renderer.root.findAllByProps({testID: 'superdigest-approve-n1'})).toHaveLength(0);
});

test('a confirmed neighbour offers connection types, and choosing one assigns it', async () => {
  const confirmed: Neighbour = {
    digest: makeDigest({id: 'n1', text: 'deep focus'}),
    similarity: 0.8,
    sharedTerms: ['deep'],
    approved: true,
  };
  mockRelated.mockResolvedValueOnce([confirmed]);
  mockRelated.mockResolvedValueOnce([{...confirmed, connectionType: 'Supports'}]);

  const renderer = await render();
  await act(async () => {
    renderer.root
      .findByProps({testID: 'superdigest-type-n1-Supports'})
      .props.onPress();
  });

  expect(mockSetType).toHaveBeenCalledWith('base', 'n1', 'Supports');
  // After the refresh the chip still renders (now as the active type).
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-type-n1-Supports'}),
  ).not.toHaveLength(0);
});

test('an unconfirmed neighbour shows no connection types', async () => {
  mockRelated.mockResolvedValue([
    {
      digest: makeDigest({id: 'n1', text: 'deep focus'}),
      similarity: 0.8,
      sharedTerms: ['deep'],
      approved: false,
    },
  ]);
  const renderer = await render();
  expect(
    renderer.root.findAllByProps({testID: 'superdigest-types-n1'}),
  ).toHaveLength(0);
});
