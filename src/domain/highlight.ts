// Splitting matched query terms out of a passage, so search results can bold the
// words that matched. Terms are the content words of the query (length >= 2),
// lowercased; matching is case-insensitive and substring-based, which mirrors how
// a reader scans a result ("learn" lights up inside "learning").

export type Segment = {text: string; match: boolean};

const SEPARATOR = /[^\p{L}\p{N}]+/u;
const MIN_TERM = 2;

// The content terms of a query, lowercased, short tokens dropped.
export function queryTerms(query: string): string[] {
  return query
    .toLowerCase()
    .split(SEPARATOR)
    .filter(term => term.length >= MIN_TERM);
}

// Break text into runs, marking each run that matches one of terms. With no
// terms the whole text is one unmatched run.
export function highlight(text: string, terms: string[]): Segment[] {
  if (terms.length === 0) {
    return [{text, match: false}];
  }
  const escaped = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(${escaped.join('|')})`, 'giu');
  const lowered = new Set(terms);
  return text
    .split(pattern)
    .filter(part => part !== '')
    .map(part => ({text: part, match: lowered.has(part.toLowerCase())}));
}
