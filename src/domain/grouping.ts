import {Digest, SourceType} from '../native/engine';

// Browse groups digests by their source category, in a fixed order, so the view
// reads the same way every time and empty categories simply do not appear.

export type DigestGroup = {
  category: SourceType;
  label: string;
  digests: Digest[];
};

const CATEGORY_ORDER: SourceType[] = [
  'DOCUMENT',
  'NOTE',
  'PASTEBOARD',
  'MANUAL',
  'UNKNOWN',
];

const CATEGORY_LABELS: Record<SourceType, string> = {
  DOCUMENT: 'Documents',
  NOTE: 'Notes',
  PASTEBOARD: 'Pasteboard',
  MANUAL: 'Manual',
  UNKNOWN: 'Other',
};

export function groupByCategory(digests: Digest[]): DigestGroup[] {
  const byCategory = new Map<SourceType, Digest[]>();
  for (const digest of digests) {
    const list = byCategory.get(digest.provenance.type) ?? [];
    list.push(digest);
    byCategory.set(digest.provenance.type, list);
  }

  return CATEGORY_ORDER.map(category => ({
    category,
    label: CATEGORY_LABELS[category],
    digests: byCategory.get(category) ?? [],
  })).filter(group => group.digests.length > 0);
}
