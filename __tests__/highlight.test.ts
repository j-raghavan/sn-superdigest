import {highlight, keywordTerms, queryTerms} from '../src/domain/highlight';

test('queryTerms lowercases and drops short tokens', () => {
  expect(queryTerms('Deep A learning!')).toEqual(['deep', 'learning']);
});

test('keywordTerms lowercases, drops short tokens, and dedupes', () => {
  expect(keywordTerms(['Learning', 'ai', 'A', 'learning'])).toEqual([
    'learning',
    'ai',
  ]);
});

test('highlight with no terms returns the whole text as one unmatched run', () => {
  expect(highlight('plain text', [])).toEqual([{text: 'plain text', match: false}]);
});

test('highlight marks the matching runs, case-insensitively', () => {
  const segments = highlight('Deep learning is deep', ['deep']);
  expect(segments.filter(segment => segment.match).map(segment => segment.text)).toEqual([
    'Deep',
    'deep',
  ]);
  expect(segments.map(segment => segment.text).join('')).toBe('Deep learning is deep');
});

test('highlight treats regex metacharacters in a term literally', () => {
  const segments = highlight('a.b and axb', ['a.b']);
  const matched = segments.filter(segment => segment.match).map(segment => segment.text);
  expect(matched).toEqual(['a.b']);
});
