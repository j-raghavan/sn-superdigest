# 0001 — Backup-first Digest access

Status: accepted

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
