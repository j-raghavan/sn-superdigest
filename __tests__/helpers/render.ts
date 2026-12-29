import {StyleSheet} from 'react-native';
import type {ReactTestRendererJSON} from 'react-test-renderer';
import type {Digest, SourceType} from '../../src/native/engine';

/** Resolve a style prop (object, array, or registered id) to a flat object. */
export function flatStyle(style: unknown): Record<string, unknown> {
  return (StyleSheet.flatten(style as never) ?? {}) as Record<string, unknown>;
}

/** Flatten a rendered tree to its visible text, so tests assert the copy shown. */
export function textOf(
  node: ReactTestRendererJSON | ReactTestRendererJSON[] | null,
): string {
  if (node == null) {
    return '';
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join(' ');
  }
  const children = node.children ?? [];
  return children
    .map(child => (typeof child === 'string' ? child : textOf(child)))
    .join('');
}

/** A Digest fixture with sensible defaults, overridable per field. */
export function makeDigest(fields: {
  id: string;
  text?: string;
  comment?: string;
  type?: SourceType;
  documentName?: string;
  page?: string | null;
  hasHandwriting?: boolean;
  createdAt?: number;
  keywords?: string[];
}): Digest {
  const documentName = fields.documentName ?? 'a';
  return {
    id: fields.id,
    text: fields.text ?? 'text',
    comment: fields.comment ?? '',
    provenance: {
      type: fields.type ?? 'NOTE',
      path: `Source/${documentName}`,
      page: fields.page ?? null,
      documentName,
    },
    createdAt: fields.createdAt ?? 0,
    modifiedAt: 0,
    hasHandwriting: fields.hasHandwriting ?? false,
    keywords: fields.keywords ?? [],
  };
}
