import {NativeModules} from 'react-native';

// Thin typed handle to the native DigestEngine (Kotlin). The engine does the
// work; this only shapes the bridge calls. The native module is absent under
// the test renderer, so engine.test.ts mocks it to pin the JS side of these
// contracts; the Kotlin marshalling is verified on the device.

export type SourceType =
  | 'DOCUMENT'
  | 'NOTE'
  | 'PASTEBOARD'
  | 'MANUAL'
  | 'UNKNOWN';

export type Provenance = {
  type: SourceType;
  path: string;
  page: string | null;
  documentName: string;
};

export type Digest = {
  id: string;
  text: string;
  comment: string;
  provenance: Provenance;
  createdAt: number;
  modifiedAt: number;
  hasHandwriting: boolean;
};

export type SearchResult = {digest: Digest; score: number};

export type EngineStatus = {version: number; digestCount: number};

export const DEFAULT_SEARCH_LIMIT = 50;

type SuperDigestEngineNative = {
  getStatus(): Promise<EngineStatus>;
  importBackup(): Promise<number>;
  all(): Promise<Digest[]>;
  search(query: string, limit: number): Promise<SearchResult[]>;
};

const native = NativeModules.SuperDigestEngine as SuperDigestEngineNative;

export const engine = {
  getStatus: (): Promise<EngineStatus> => native.getStatus(),
  // Import the newest Digest backup from the device's EXPORT folder; resolves
  // the number of digests imported.
  importBackup: (): Promise<number> => native.importBackup(),
  all: (): Promise<Digest[]> => native.all(),
  search: (query: string, limit = DEFAULT_SEARCH_LIMIT): Promise<SearchResult[]> =>
    native.search(query, limit),
};
