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

// The terms to bold for a theme: its keywords, lowercased, short tokens and
// duplicates dropped, so a theme's digests can bold the words that place them in
// it. Keywords arrive as single lowercase tokens from the engine; this keeps the
// highlighter's input the same shape whether it comes from a query or a theme.
export function keywordTerms(keywords: string[]): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const keyword of keywords) {
    const term = keyword.toLowerCase();
    if (term.length >= MIN_TERM && !seen.has(term)) {
      seen.add(term);
      terms.push(term);
    }
  }
  return terms;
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
