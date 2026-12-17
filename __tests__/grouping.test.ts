import {groupByCategory} from '../src/domain/grouping';
import {makeDigest} from './helpers/render';

test('groups digests by category in a fixed order, omitting empty categories', () => {
  const groups = groupByCategory([
    makeDigest({id: '1', type: 'NOTE'}),
    makeDigest({id: '2', type: 'DOCUMENT'}),
    makeDigest({id: '3', type: 'NOTE'}),
  ]);

  expect(groups.map(g => g.label)).toEqual(['Documents', 'Notes']);
  expect(groups[0].digests.map(d => d.id)).toEqual(['2']);
  expect(groups[1].digests.map(d => d.id)).toEqual(['1', '3']);
});

test('preserves input order within a category', () => {
  const groups = groupByCategory([
    makeDigest({id: 'b', type: 'MANUAL'}),
    makeDigest({id: 'a', type: 'MANUAL'}),
  ]);
  expect(groups[0].digests.map(d => d.id)).toEqual(['b', 'a']);
});

test('labels an unrecognized source category as Other', () => {
  const groups = groupByCategory([makeDigest({id: '1', type: 'UNKNOWN'})]);
  expect(groups.map(g => g.label)).toEqual(['Other']);
});

test('returns nothing for no digests', () => {
  expect(groupByCategory([])).toEqual([]);
});
