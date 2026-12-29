import {NativeEventEmitter, NativeModules} from 'react-native';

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
  // The keywords the user added to this digest themselves. Empty for most; the
  // engine attaches them so they are searchable and shown on the digest.
  keywords: string[];
};

export type SearchResult = {digest: Digest; score: number};

// A related digest, with how similar it is and the terms the two share (the "why").
export type Neighbour = {
  digest: Digest;
  similarity: number;
  sharedTerms: string[];
  approved: boolean;
  // The semantic type the user gave a confirmed link, if any ("Supports", ...).
  connectionType?: string;
};

// The semantic types a user can give a confirmed link, from the review. The
// first is the default a generic suggestion carries until the user refines it.
export const CONNECTION_TYPES = [
  'Related to',
  'Supports',
  'Contrasts with',
  'Extends',
  'Example of',
] as const;

// A theme: related digests, keyword labels, and a short representative summary.
export type Cluster = {
  label: string;
  keywords: string[];
  summary: string;
  members: Digest[];
};

// A theme as the UI shows it: a cluster with a stable signature (for rename,
// pin and merge, so a choice survives reclustering, or the custom theme's id when
// custom), whether the user has pinned it, whether it is a merge of two or more
// themes, and whether it is a theme the user created themselves (its members are
// the digests they assigned, and its signature is the custom theme's id). A custom
// theme with a non-empty query is a saved-search theme: its members are the live
// matches of that query, and the query is the only thing empty for every other theme.
export type Theme = Cluster & {
  signature: string;
  pinned: boolean;
  merged: boolean;
  custom: boolean;
  query: string;
  // The digest ids excluded from a saved-search theme (empty for every other
  // theme), so the UI can offer to add an excluded digest back.
  excludedIds: string[];
};

// A theme placed on the knowledge map: position and radius are 0..1.
export type MapNode = {
  cluster: Cluster;
  x: number;
  y: number;
  radius: number;
};

// A theme in the knowledge graph, drawn around the central Collection node.
export type ThemeGraphNode = {
  label: string;
  size: number;
  keywords: string[];
  summary: string;
};

// A cross-theme connection: a and b index into the graph's themes, weight is how
// many digest links back it, confirmed is true when the user confirmed one.
export type ThemeGraphLink = {
  a: number;
  b: number;
  weight: number;
  confirmed: boolean;
};

export type ThemeGraph = {themes: ThemeGraphNode[]; links: ThemeGraphLink[]};

export type EngineStatus = {version: number; digestCount: number};

// A stage of a long import the UI can name while the user waits. READING covers
// parsing and indexing; CLUSTERING and LABELING are the slow passes over a large
// collection and carry a running count (done of total). A total of 0 means the
// stage has no meaningful count, so the UI shows the name without a bar.
export type ProgressPhase = 'READING' | 'CLUSTERING' | 'LABELING';
export type Progress = {phase: ProgressPhase; done: number; total: number};

export const DEFAULT_SEARCH_LIMIT = 50;
export const DEFAULT_RELATED_LIMIT = 10;
export const DEFAULT_REDISCOVER = 5;
export const DEFAULT_FLASHCARDS = 20;

// A cloze-deletion flashcard: a passage with one salient word hidden, the word
// to recall, and where the passage came from.
export type Flashcard = {
  prompt: string;
  answer: string;
  source: string;
};

type SuperDigestEngineNative = {
  getStatus(): Promise<EngineStatus>;
  refresh(): Promise<number>;
  importBackup(path: string): Promise<number>;
  all(): Promise<Digest[]>;
  rediscover(count: number): Promise<Digest[]>;
  flashcards(count: number): Promise<Flashcard[]>;
  search(query: string, limit: number): Promise<SearchResult[]>;
  related(id: string, limit: number): Promise<Neighbour[]>;
  map(): Promise<MapNode[]>;
  themes(): Promise<Theme[]>;
  themeGraph(): Promise<ThemeGraph>;
  decideLink(a: string, b: string, approve: boolean): Promise<void>;
  setLinkType(a: string, b: string, type: string): Promise<void>;
  exportResearch(): Promise<string>;
  helpSeen(dir: string | null): Promise<boolean>;
  markHelpSeen(dir: string | null): Promise<void>;
  renameTheme(signature: string, name: string): Promise<void>;
  pinTheme(signature: string, pin: boolean): Promise<void>;
  mergeThemes(a: string, b: string): Promise<void>;
  unmergeTheme(signature: string): Promise<void>;
  createCustomTheme(name: string): Promise<string>;
  createCustomThemeWith(name: string, digestId: string): Promise<string>;
  createSearchTheme(name: string, query: string): Promise<string>;
  renameCustomTheme(id: string, name: string): Promise<void>;
  deleteCustomTheme(id: string): Promise<void>;
  addToCustomTheme(id: string, digestId: string): Promise<void>;
  removeFromCustomTheme(id: string, digestId: string): Promise<void>;
  addManyToCustomTheme(id: string, digestIds: string[]): Promise<void>;
  createCustomThemeWithMany(name: string, digestIds: string[]): Promise<string>;
  hideDigest(id: string): Promise<void>;
  unhideDigest(id: string): Promise<void>;
  hideDigests(ids: string[]): Promise<void>;
  unhideDigests(ids: string[]): Promise<void>;
  addKeyword(id: string, keyword: string): Promise<void>;
  removeKeyword(id: string, keyword: string): Promise<void>;
  addKeywordToMany(ids: string[], keyword: string): Promise<void>;
  export(asMarkdown: boolean): Promise<string>;
};

const native = NativeModules.SuperDigestEngine as SuperDigestEngineNative;

// The device event the native engine emits as it works through a load. Built
// lazily so importing this module never touches NativeEventEmitter (the native
// module is absent under the test renderer).
const PROGRESS_EVENT = 'SuperDigestProgress';
let progressEmitter: NativeEventEmitter | null = null;
const emitter = (): NativeEventEmitter => {
  if (progressEmitter === null) {
    progressEmitter = new NativeEventEmitter(NativeModules.SuperDigestEngine);
  }
  return progressEmitter;
};

export const engine = {
  getStatus: (): Promise<EngineStatus> => native.getStatus(),
  // Read the live Digest collection from the device, always current; resolves
  // the number loaded. Rejects when the live provider is unavailable, and the
  // caller falls back to importing a backup.
  refresh: (): Promise<number> => native.refresh(),
  // Import the Digest backup at the given path; resolves the number imported.
  importBackup: (path: string): Promise<number> => native.importBackup(path),
  all: (): Promise<Digest[]> => native.all(),
  // A spread of older digests to revisit, for retention.
  rediscover: (count = DEFAULT_REDISCOVER): Promise<Digest[]> =>
    native.rediscover(count),
  // Cloze-deletion flashcards from the digests, for active recall.
  flashcards: (count = DEFAULT_FLASHCARDS): Promise<Flashcard[]> =>
    native.flashcards(count),
  search: (query: string, limit = DEFAULT_SEARCH_LIMIT): Promise<SearchResult[]> =>
    native.search(query, limit),
  // The digests most related to this one, best first, each with the terms they share.
  related: (
    digest: Digest,
    limit = DEFAULT_RELATED_LIMIT,
  ): Promise<Neighbour[]> => native.related(digest.id, limit),
  // The theme clusters placed on the knowledge map (static layout).
  map: (): Promise<MapNode[]> => native.map(),
  // Every theme, pinned first then biggest: the full list behind the scrolling
  // tabs, so a large collection's themes are all reachable past the map's cap.
  themes: (): Promise<Theme[]> => native.themes(),
  // The knowledge graph: themes and the cross-theme connections between them.
  themeGraph: (): Promise<ThemeGraph> => native.themeGraph(),
  // Give a theme a custom name (a blank name clears it), keyed by its signature
  // so the name survives reclustering.
  renameTheme: (signature: string, name: string): Promise<void> =>
    native.renameTheme(signature, name),
  // Pin or unpin a theme, so it stays first and is never dropped by the map's cap.
  pinTheme: (signature: string, pin: boolean): Promise<void> =>
    native.pinTheme(signature, pin),
  // Merge two themes into one, keyed by signature so the merge survives reclustering.
  mergeThemes: (a: string, b: string): Promise<void> =>
    native.mergeThemes(a, b),
  // Break up a merged theme back into its parts.
  unmergeTheme: (signature: string): Promise<void> =>
    native.unmergeTheme(signature),
  // Create a theme the user fills themselves; resolves its new stable id.
  createCustomTheme: (name: string): Promise<string> =>
    native.createCustomTheme(name),

  // Create a theme and file a digest into it in one atomic save.
  createCustomThemeWith: (name: string, digestId: string): Promise<string> =>
    native.createCustomThemeWith(name, digestId),

  createSearchTheme: (name: string, query: string): Promise<string> =>
    native.createSearchTheme(name, query),
  // Rename a custom theme.
  renameCustomTheme: (id: string, name: string): Promise<void> =>
    native.renameCustomTheme(id, name),
  // Delete a custom theme; its members fall back to their automatic themes.
  deleteCustomTheme: (id: string): Promise<void> =>
    native.deleteCustomTheme(id),
  // Add a digest to a custom theme, taking it out of any other custom theme.
  addToCustomTheme: (id: string, digestId: string): Promise<void> =>
    native.addToCustomTheme(id, digestId),
  // Remove a digest from a custom theme; it returns to its automatic theme.
  removeFromCustomTheme: (id: string, digestId: string): Promise<void> =>
    native.removeFromCustomTheme(id, digestId),
  // File a whole selection of digests into a custom theme in one save.
  addManyToCustomTheme: (id: string, digestIds: string[]): Promise<void> =>
    native.addManyToCustomTheme(id, digestIds),
  // Create a theme and file a whole selection of digests into it in one atomic save.
  createCustomThemeWithMany: (
    name: string,
    digestIds: string[],
  ): Promise<string> => native.createCustomThemeWithMany(name, digestIds),
  // Remove a digest from SuperDigest (a reversible soft delete; the device's own
  // Digest collection is never touched).
  hideDigest: (id: string): Promise<void> => native.hideDigest(id),
  // Restore a removed digest.
  unhideDigest: (id: string): Promise<void> => native.unhideDigest(id),
  // Remove a whole selection of digests in one save (reversible).
  hideDigests: (ids: string[]): Promise<void> => native.hideDigests(ids),
  // Restore a whole selection of digests in one save.
  unhideDigests: (ids: string[]): Promise<void> => native.unhideDigests(ids),
  // Add a keyword to a digest, so it is searchable by it and shows it.
  addKeyword: (id: string, keyword: string): Promise<void> =>
    native.addKeyword(id, keyword),
  // Remove a keyword the user added to a digest.
  removeKeyword: (id: string, keyword: string): Promise<void> =>
    native.removeKeyword(id, keyword),
  // Add one keyword to a whole selection of digests in one save.
  addKeywordToMany: (ids: string[], keyword: string): Promise<void> =>
    native.addKeywordToMany(ids, keyword),
  // Confirm a suggested link, so it is kept and pinned in future suggestions.
  approveLink: (a: string, b: string): Promise<void> =>
    native.decideLink(a, b, true),
  // Dismiss a suggested link, so it is never suggested again.
  rejectLink: (a: string, b: string): Promise<void> =>
    native.decideLink(a, b, false),
  // Confirm a link and give it a semantic type (a blank type clears it).
  setLinkType: (a: string, b: string, type: string): Promise<void> =>
    native.setLinkType(a, b, type),
  // Write the digests to a portable file the user owns (Markdown or JSON);
  // resolves the file's path on the device.
  exportDigests: (asMarkdown: boolean): Promise<string> =>
    native.export(asMarkdown),
  // Write a research document (themes with their passages and the confirmed
  // connections between them); resolves the file's path on the device.
  exportResearch: (): Promise<string> => native.exportResearch(),
  // Whether the user has already seen the first-run help overlay in this
  // install. [dir] is the plugin's own install directory (from
  // PluginManager.getPluginDirPath), so the marker is wiped on reinstall and the
  // tour returns for each new build; pass null to fall back to private storage.
  helpSeen: (dir: string | null): Promise<boolean> => native.helpSeen(dir),
  // Remember that the user has seen the help overlay for this install.
  markHelpSeen: (dir: string | null): Promise<void> => native.markHelpSeen(dir),
  // Subscribe to import/clustering progress as the engine works through a load;
  // returns an unsubscribe function to call when the wait is over.
  onProgress: (listener: (progress: Progress) => void): (() => void) => {
    const subscription = emitter().addListener(PROGRESS_EVENT, listener);
    return () => subscription.remove();
  },
};
