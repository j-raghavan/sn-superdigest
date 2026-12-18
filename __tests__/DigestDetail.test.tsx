jest.mock('../src/native/engine', () => ({}));

import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import DigestDetail from '../src/ui/DigestDetail';
import {makeDigest, textOf} from './helpers/render';

async function render(props: Partial<React.ComponentProps<typeof DigestDetail>>) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <DigestDetail
        digest={props.digest!}
        onClose={props.onClose ?? jest.fn()}
        onRelated={props.onRelated ?? jest.fn()}
        onOpenSource={props.onOpenSource ?? jest.fn()}
      />,
    );
  });
  return renderer!;
}

test('shows the excerpt, annotations and source', async () => {
  const digest = makeDigest({
    id: '1',
    text: 'deep work is valuable',
    comment: 'my note',
    documentName: 'Book',
    page: '17',
  });
  const content = textOf((await render({digest})).toJSON());
  expect(content).toContain('deep work is valuable');
  expect(content).toContain('my note');
  expect(content).toContain('Book · p.17');
  expect(content).toContain('Open source');
  expect(content).toContain('See related digests');
});

test('shows a placeholder when there are no annotations', async () => {
  const digest = makeDigest({id: '1', text: 'x', comment: '   '});
  expect(textOf((await render({digest})).toJSON())).toContain('No annotations');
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
