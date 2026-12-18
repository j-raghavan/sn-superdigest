# 0001: Backup-first Digest access

Status: amended 2026-12-17 (see Update: live provider primary on current firmware)

## Context

Digest records live in a system app (`com.ratta.supernote.knowledge`). Two ways
to read them exist:

1. **An exported Digest backup** the user produces from the Digest app, which
   lands in shared storage a plugin can read with `FILE:READ`.
2. **The `content://com.ratta.supernote.knowledge.provider` content provider.**
   It is undocumented, was reverse-engineered by decompiling the on-device APK,
   and its trusted-caller allowlist does not include the plugin host. Plugins
   reach it today only through firmware behavior that is not guaranteed, and the
   schema was pinned to one firmware version that "could change on any firmware
   update with no changelog."

## Decision

The backup import is the permanent spine. SuperDigest reads an exported backup,
normalizes it, and builds its own index. Everything downstream (search,
relationships, the graph, export) depends only on that normalized model, never
on the provider.

The live provider is treated as an optional enhancement behind a single adapter
interface, feature-flagged off, with version detection. It is enabled only if a
supported, permission-compliant path becomes available (for example, with
Ratta's agreement).

## Consequences

- The product works, and can pass plugin-store review, without depending on an
  undocumented interface.
- Import costs the user one explicit action (export a backup, then import it).
  That is an acceptable trade for durability.
- If the live provider is enabled later, it slots in behind the adapter without
  touching the rest of the code, and the near-zero-setup experience becomes real.

## Update: live provider primary on current firmware

Verified on the device (Chauvet E103), two of the original assumptions turned
out not to hold:

- The provider's gate is the permission
  `com.ratta.supernote.knowledge.permission.READ_KNOWLEDGE`, whose
  `protectionLevel` is `normal`. A normal permission is granted at install to
  any app that declares it, with no signature match and no prompt. The earlier
  "trusted-caller allowlist does not include the plugin host" no longer
  describes this firmware.
- A plugin installs as its own package with its own manifest (confirmed: a
  sibling plugin holds `RECORD_AUDIO` from its own manifest), so SuperDigest can
  declare `READ_KNOWLEDGE` and query
  `content://com.ratta.supernote.knowledge.provider/knowledge` directly.

So the live provider is now the **primary, automatic** source: on open,
SuperDigest reads the live `knowledge` table (`state != 1`, newest first) and
makes it current, with no manual export. The `.snbak` import stays as the
**fallback** behind the same `load` seam, used when the provider is unavailable
(older firmware, withheld permission, or a future break). The provider is
undocumented and its schema can change on a firmware update with no changelog,
which is exactly why the fallback is kept rather than removed. The decompiled
column and URI details are recorded in docs/digest-backup-format.md.
