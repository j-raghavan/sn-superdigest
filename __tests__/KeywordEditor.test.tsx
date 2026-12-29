import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import KeywordEditor from '../src/ui/KeywordEditor';
import {textOf} from './helpers/render';

const onAdd = jest.fn();
const onRemove = jest.fn();

beforeEach(() => {
  onAdd.mockReset();
  onRemove.mockReset();
});

function render(keywords: string[]) {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <KeywordEditor
        prefix="kw"
        keywords={keywords}
        onAdd={onAdd}
        onRemove={onRemove}
      />,
    );
  });
  return renderer!;
}

function type(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  act(() => {
    renderer.root.findByProps({testID: 'kw-keyword-input'}).props.onChangeText(text);
  });
}

test('lists the keywords as chips', () => {
  const renderer = render(['focus', 'depth']);
  expect(textOf(renderer.toJSON())).toContain('focus');
  expect(textOf(renderer.toJSON())).toContain('depth');
});

test('the Add button adds the trimmed keyword and clears the box', () => {
  const renderer = render([]);
  type(renderer, '  focus  ');
  act(() => {
    renderer.root.findByProps({testID: 'kw-keyword-add'}).props.onPress();
  });
  expect(onAdd).toHaveBeenCalledWith('focus');
  // The box is cleared after a successful add.
  expect(renderer.root.findByProps({testID: 'kw-keyword-input'}).props.value).toBe('');
});

test('submitting from the keyboard adds the keyword too', () => {
  const renderer = render([]);
  type(renderer, 'depth');
  act(() => {
    renderer.root.findByProps({testID: 'kw-keyword-input'}).props.onSubmitEditing();
  });
  expect(onAdd).toHaveBeenCalledWith('depth');
});

test('a blank keyword is ignored but still clears the box', () => {
  const renderer = render([]);
  type(renderer, '   ');
  act(() => {
    renderer.root.findByProps({testID: 'kw-keyword-add'}).props.onPress();
  });
  expect(onAdd).not.toHaveBeenCalled();
  expect(renderer.root.findByProps({testID: 'kw-keyword-input'}).props.value).toBe('');
});

test('tapping a keyword chip removes it', () => {
  const renderer = render(['focus']);
  act(() => {
    renderer.root.findByProps({testID: 'kw-keyword-focus'}).props.onPress();
  });
  expect(onRemove).toHaveBeenCalledWith('focus');
});
