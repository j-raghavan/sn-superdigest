// The file permissions SuperDigest uses. Chauvet denies shared storage (EXPORT,
// Document, Note, MyStyle, ...) by default; only the plugin's own directory is
// exempt. Each permission is declared in PluginConfig.json under
// `uses-permissions` and requested at runtime, since declaration alone leaves
// hasPermission at 0. READ lets SuperDigest import a Digest backup from EXPORT,
// WRITE lets it write Markdown/JSON exports and its own index, and DELETE lets
// it manage its own folder. A refused native file call throws, so access is
// settled on load before anything touches shared storage.
// Ref: docs.supernote.com/en/plugin-base/permission

import {PluginManager} from 'sn-plugin-lib';
import {TAG, infoLog} from '../diagnostics/log';

export const FILE_READ = 'plugin.permission.FILE:READ';
export const FILE_WRITE = 'plugin.permission.FILE:WRITE';
export const FILE_DELETE = 'plugin.permission.FILE:DELETE';

const ALL = [FILE_READ, FILE_WRITE, FILE_DELETE];

/**
 * Ask for read, write and delete as the plugin loads. Each is asked for only
 * when not granted yet (hasPermission: 0 not granted, 1 or 2 granted;
 * requestPermission: 0 deny, 1 while-using, 2 always, -1 cancel). A request
 * never rejects:
 * a failure counts as not granted and the next permission is still asked for.
 * Resolves true only when all three are granted.
 */
export async function requestFileAccess(): Promise<boolean> {
  let granted = true;
  for (const name of ALL) {
    try {
      const had = await PluginManager.hasPermission(name);
      const got = had > 0 ? had : await PluginManager.requestPermission(name);
      infoLog(`${TAG}[PERM] ${name} -> ${got}`);
      if (got <= 0) {
        granted = false;
      }
    } catch (error) {
      infoLog(`${TAG}[PERM] ${name} failed: ${String(error)}`);
      granted = false;
    }
  }
  return granted;
}
