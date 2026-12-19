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
