# Digest backup (`.snbak`) format

Reference for the format SuperDigest imports. It is the output of M1's first
task (the backup-format spike) and the basis for the importer and the
normalized model. See [ADR 0001](adr/0001-backup-first-digest-access.md) for why
the backup, not the live content provider, is the import spine.

## Where it comes from

A Digest backup is produced on the device under Settings, System, Backup and
Restore. The file lands in the `EXPORT` folder as `Supernote_<date>.snbak` and
is moved off the device over USB, Browse and Access, email or cloud. Reading it
needs only `FILE:READ` on shared storage.

The backup is now the fallback. The primary, always-current source is the live
provider (see Live provider below, and ADR 0001's Update); both map to the same
normalized model.

## Live provider (primary source)

The Supernote Digest feature is the system app `com.ratta.supernote.knowledge`.
Its live data is reachable through the content provider
`content://com.ratta.supernote.knowledge.provider`, gated by the permission
`com.ratta.supernote.knowledge.permission.READ_KNOWLEDGE` (`protectionLevel`
normal, so granted at install to any app that declares it). SuperDigest installs
as its own package, declares the permission in its manifest, and queries it.

- URI for every digest: `content://com.ratta.supernote.knowledge.provider/knowledge`
  (a directory query returning all rows of the `knowledge` table).
- Live filter: `state != 1` (a row with `state` 1 is deleted). Order:
  `last_modified_time DESC`.
- The `knowledge` table columns are snake_case versions of the backup's
  camelCase keys: `content`, `comment_str`, `knowledge_base_unique_attribute`,
  `source_type`, `source_path`, `source_page`, `creation_time`,
  `last_modified_time`, `comment_hand_write_name`, `state`. They map to the same
  normalized `Digest` as the backup (below).

This provider is undocumented and reverse-engineered from the app on the device,
so its schema or permission could change on a firmware update with no changelog.
That is why the `.snbak` import is kept as the fallback behind the same seam.

## Container

`.snbak` is a plain ZIP archive. No custom container, no encryption. It holds:

1. `knowledge.json`, a JSON array of digest entries (the text and all metadata).
2. Zero or more Supernote `.mark` files, the binary handwriting of handwritten
   comments, referenced per entry by name.

Entry paths vary between firmware and export paths (the device backup and the
web export have been seen to differ), so the importer matches by a
case-insensitive suffix (`endsWith("knowledge.json")`, and the mark file by its
referenced name) rather than a fixed path, and reports the archive's real entry
names when an expected one is missing. This mirrors how the reference parser was
hardened after real-world failures.

## `knowledge.json`

A JSON array. Keys are camelCase (this is the serialized shape, distinct from
the live content provider's snake_case columns). Each entry:

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | number | Row id in the device knowledge store. |
| `content` | string | The digest text: the highlighted or typed passage. |
| `knowledgeBaseUniqueAttribute` | string | Stable per-digest key in the store. |
| `sourceType` | number | Where it came from (see values below). |
| `sourcePath` | string | Full source path; the document name is the basename without extension. |
| `sourcePage` | string? | Source page, when the source has pages. |
| `metadata` | string | Opaque metadata blob (serialized; contents not relied on). |
| `commentStr` | string | Typed comment attached to the digest. |
| `commentHandwriteName` | string? | File name of the handwritten comment's `.mark`, when present. |
| `handwriteMD5` | string | Checksum of the handwriting. |
| `dataMD5` | string | Checksum of the entry data. |
| `creationTime` | number | Epoch milliseconds; stable enough to key a digest on. |
| `lastModifiedTime` | number | Epoch milliseconds. |
| `serviceId` | number | Internal service id. |
| `state` | number | Internal state flag. |
| `pendingSync` / `syncLock` / `syncState` | boolean / boolean / number | Cloud-sync bookkeeping, not used by SuperDigest. |

`sourceType` values (to confirm against a real sample before relying on the
labels): 1 Document, 2 Note, 3 pasteboard, 4 Manual.

The importer depends only on `content`, `sourceType`, `sourcePath`,
`sourcePage`, `creationTime`, `lastModifiedTime`, `commentStr`,
`knowledgeBaseUniqueAttribute` and `commentHandwriteName`. The sync and checksum
fields are read but ignored.

## Handwritten marks (`.mark`)

Handwritten comments are stored as Supernote `.mark` files, the same binary
format as `.note`: a 24-byte `markSN_FILE_VER_<yyyymmdd>` signature, a trailing
4-byte little-endian pointer to a footer of `<KEY:value>` pairs that indexes
pages, and per-page layers whose bitmaps are `RATTA_RLE` encoded. Page size is
1404x1872, or 1920x2560 on Manta (`APPLY_EQUIPMENT` `N5`); landscape
orientations (1090, 1270) swap the axes.

Rendering a `.mark` to an image is not needed for v0.1: the digest text lives in
`knowledge.json`. It is deferred, and if added it will be a fresh Kotlin
implementation written from the format above, not ported code. The only public
description of the `RATTA_RLE` rendering is in GPL-3.0 projects
(supernote-typescript, and the supernote-obsidian-digest plugin derived from
it), so that code is kept out of this MIT codebase.

## Normalized model

The importer reads the ZIP, parses `knowledge.json`, and maps each entry to the
engine's own `Digest` record, keyed by `knowledgeBaseUniqueAttribute` with
`creationTime` as a fallback id:

- text: `content`
- comment: `commentStr`
- source: `{ type: sourceType, path: sourcePath, page: sourcePage, name: basename(sourcePath) }`
- times: `creationTime`, `lastModifiedTime`
- hasHandwriting: `commentHandwriteName` present

Everything downstream (search, related digests, clustering, the map, export)
reads this model, never the backup shape, so a later source (a second backup
format, or the live provider behind its adapter) only has to produce the same
`Digest` records.

## Importer decisions

- Parse in the native Kotlin engine: unzip plus JSON, no third-party native
  dependency, no GPL code.
- Match archive entries by case-insensitive suffix, and fail with the real entry
  listing when `knowledge.json` is absent, so an unexpected export is diagnosable
  rather than silently empty.
- Text first: v0.1 imports and indexes the text; handwriting rendering is later.

## Sources

- supernote-obsidian-digest (Tboules), the working `.snbak` parser:
  https://github.com/Tboules/supernote-obsidian-digest
- supernote-typescript (Brandon Philips), the `.note` / `.mark` parser it adapts:
  https://github.com/philips/supernote-typescript
- Supernote support, backing up and restoring digests:
  https://support.supernote.com/en_US/back-up-and-restore-digests
