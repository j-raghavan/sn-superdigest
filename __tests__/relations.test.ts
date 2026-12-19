import {
  countLabel,
  groupRelated,
  leadLine,
  relationReasons,
  shortDate,
  sourceLabel,
} from '../src/domain/relations';
import type {Neighbour} from '../src/native/engine';
import {makeDigest} from './helpers/render';

function neighbour(fields: Parameters<typeof makeDigest>[0], sharedTerms: string[]): Neighbour {
  return {digest: makeDigest(fields), similarity: 0.5, sharedTerms, approved: false};
}

test('reports the shared terms', () => {
  const base = makeDigest({id: '1', documentName: 'Book', type: 'DOCUMENT'});
  const reasons = relationReasons(
    base,
    neighbour({id: '2', documentName: 'Other', type: 'NOTE'}, ['deep', 'work']),
  );
  expect(reasons).toContain('Shares deep, work');
});

test('flags a shared document', () => {
  const base = makeDigest({id: '1', documentName: 'Book', type: 'DOCUMENT'});
  const reasons = relationReasons(
    base,
    neighbour({id: '2', documentName: 'Book', type: 'DOCUMENT'}, []),
  );
  expect(reasons).toContain('Same document');
});

test('flags the same category when the document differs but the type matches', () => {
  const base = makeDigest({id: '1', documentName: 'Book', type: 'NOTE'});
  const reasons = relationReasons(
    base,
    neighbour({id: '2', documentName: 'Other', type: 'NOTE'}, []),
  );
  expect(reasons).toEqual(['Same category']);
});

test('no relation reasons when nothing is shared', () => {
  const base = makeDigest({id: '1', documentName: 'Book', type: 'DOCUMENT'});
  const reasons = relationReasons(
    base,
    neighbour({id: '2', documentName: 'Other', type: 'NOTE'}, []),
  );
  expect(reasons).toEqual([]);
});

test('sourceLabel includes the page when present', () => {
  expect(sourceLabel(makeDigest({id: '1', documentName: 'Book', page: '17'}))).toBe(
    'Book · p.17',
  );
  expect(sourceLabel(makeDigest({id: '2', documentName: 'Book'}))).toBe('Book');
});

test('groupRelated leads with confirmed, then cross-source, then same-document', () => {
  const base = makeDigest({id: 'b', documentName: 'Book', type: 'DOCUMENT'});
  const confirmed = {...neighbour({id: '1', documentName: 'Book'}, ['x']), approved: true};
  const across = neighbour({id: '2', documentName: 'Paper'}, ['y']);
  const same = neighbour({id: '3', documentName: 'Book'}, ['z']);

  const sections = groupRelated(base, [same, across, confirmed]);

  expect(sections.map(s => s.key)).toEqual(['confirmed', 'across', 'same']);
  expect(sections[0].neighbours.map(n => n.digest.id)).toEqual(['1']);
  expect(sections[1].neighbours.map(n => n.digest.id)).toEqual(['2']);
  expect(sections[2].neighbours.map(n => n.digest.id)).toEqual(['3']);
});

test('groupRelated drops empty sections', () => {
  const base = makeDigest({id: 'b', documentName: 'Book'});
  const across = neighbour({id: '2', documentName: 'Paper'}, ['y']);
  const sections = groupRelated(base, [across]);
  expect(sections.map(s => s.key)).toEqual(['across']);
});

test('countLabel is singular for one and plural otherwise', () => {
  expect(countLabel(1, 'digest')).toBe('1 digest');
  expect(countLabel(0, 'digest')).toBe('0 digests');
  expect(countLabel(17, 'theme')).toBe('17 themes');
});

test('leadLine keeps short text and trims long text at a word, else hard-cuts', () => {
  expect(leadLine('short enough')).toBe('short enough'); // default max, no trim
  const lead = leadLine('This is a long passage to be trimmed somewhere', 20);
  expect(lead.endsWith('…')).toBe(true);
  expect(lead).not.toContain('trimmed');
  expect(leadLine('x'.repeat(40), 10)).toBe('xxxxxxxxxx…'); // no space to break on
});

test('shortDate formats a timestamp and blanks an unset one', () => {
  // 2026-11-09T12:00:00Z
  expect(shortDate(Date.UTC(2026, 10, 9, 12))).toBe('Nov 9, 2026');
  expect(shortDate(0)).toBe('');
});
