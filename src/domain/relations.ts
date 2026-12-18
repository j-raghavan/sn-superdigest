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
