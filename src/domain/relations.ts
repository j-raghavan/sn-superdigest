import {Digest, Neighbour} from '../native/engine';

/**
 * The short, human reasons a neighbour is related to a digest, for the "why":
 * the terms they share, and whether they come from the same document or at
 * least the same category of source. Same-document implies same category, so
 * only the stronger of the two is shown.
 */
export function relationReasons(base: Digest, neighbour: Neighbour): string[] {
  const reasons: string[] = [];
  if (neighbour.sharedTerms.length > 0) {
    reasons.push(`Shares ${neighbour.sharedTerms.join(', ')}`);
  }
  if (neighbour.digest.provenance.documentName === base.provenance.documentName) {
    reasons.push('Same document');
  } else if (neighbour.digest.provenance.type === base.provenance.type) {
    reasons.push('Same category');
  }
  return reasons;
}

export type RelatedSection = {key: string; label: string; neighbours: Neighbour[]};

/**
 * Groups related digests so the strongest discoveries lead: links the user has
 * confirmed first, then matches from a different source (a real cross-document
 * discovery), then matches within the same document (the weakest signal, since
 * neighbouring passages of one book naturally share words). Empty groups are
 * dropped. This answers the review's point that same-document overlap and
 * confirmed links should be separated from genuine cross-source connections.
 */
export function groupRelated(base: Digest, neighbours: Neighbour[]): RelatedSection[] {
  const confirmed: Neighbour[] = [];
  const across: Neighbour[] = [];
  const same: Neighbour[] = [];
  for (const neighbour of neighbours) {
    if (neighbour.approved) {
      confirmed.push(neighbour);
    } else if (
      neighbour.digest.provenance.documentName !== base.provenance.documentName
    ) {
      across.push(neighbour);
    } else {
      same.push(neighbour);
    }
  }
  return [
    {key: 'confirmed', label: 'Confirmed', neighbours: confirmed},
    {key: 'across', label: 'Across sources', neighbours: across},
    {key: 'same', label: 'Same document', neighbours: same},
  ].filter(section => section.neighbours.length > 0);
}

/** The source label a digest jumps back to: its document, with page when it has one. */
export function sourceLabel(digest: Digest): string {
  const {documentName, page} = digest.provenance;
  return page ? `${documentName} · p.${page}` : documentName;
}

/** A count with a correctly singular/plural noun: "1 digest", "17 digests". */
export function countLabel(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

/**
 * A short, clean lead for a passage: its opening, cut at a word boundary with an
 * ellipsis when it runs past `max`. Used for leaf labels on the map and the
 * descriptive title on the digest detail.
 */
export function leadLine(text: string, max = 56): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) {
    return trimmed;
  }
  const cut = trimmed.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** A short, stable date for a digest's timestamp (epoch ms); empty when unset. */
export function shortDate(ms: number): string {
  if (!ms) {
    return '';
  }
  const date = new Date(ms);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}
