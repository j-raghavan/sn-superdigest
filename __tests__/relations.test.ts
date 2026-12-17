import {relationReasons, sourceLabel} from '../src/domain/relations';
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
