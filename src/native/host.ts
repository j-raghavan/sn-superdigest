import {PluginFileAPI, RattaFileSelector} from 'sn-plugin-lib';
import {Digest} from './engine';

// The device interactions that go through sn-plugin-lib rather than the native
// engine: letting the user pick a Digest backup to import, and opening a
// digest's source document. Kept thin and separate so the engine shim stays
// pure and the UI asks through one place. Neither throws.

// RattaFileSelector.selectFile's selectType for a single file.
const SINGLE_FILE = 1;
// sn-plugin-lib's "open at the last page left" when a digest has no page.
const WHOLE_DOCUMENT = -1;

/** Let the user pick a `.snbak` Digest backup; resolves its path, or null if cancelled. */
export async function pickBackup(): Promise<string | null> {
  const picked: unknown = await RattaFileSelector.selectFile({
    selectType: SINGLE_FILE,
    suffixList: ['snbak'],
    maxNum: 1,
    title: 'Import a Digest backup',
  });
  const path: unknown = Array.isArray(picked) ? picked[0] : null;
  return typeof path === 'string' && path !== '' ? path : null;
}

/** Open a digest's source document on the device, at its page when it has one. */
export async function openSource(digest: Digest): Promise<boolean> {
  const {path, page} = digest.provenance;
  if (path === '') {
    return false;
  }
  const trimmed = page?.trim() ?? '';
  const asNumber = trimmed === '' ? WHOLE_DOCUMENT : Number(trimmed);
  const target = Number.isFinite(asNumber) ? asNumber : WHOLE_DOCUMENT;
  const result: unknown = await PluginFileAPI.openFile(path, target);
  if (result === true) {
    return true;
  }
  return (
    typeof result === 'object' &&
    result !== null &&
    (result as {success?: boolean}).success === true
  );
}
