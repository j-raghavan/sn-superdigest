// Two diagnostic helpers with different visibility profiles.
//
// debugLog — __DEV__-gated. Collapses to a no-op in production bundles (Metro
// builds with --dev false set __DEV__ to false). Use for chatty per-event logs
// whose signal isn't worth shipping.
//
// infoLog — always emits via console.warn, so the line survives production
// bundles and lands in logcat. Use for the small set of "what just happened"
// lines worth having for support. Keep it to ids, counts and booleans; never
// digest text or note paths.

/** What every line SuperDigest logs starts with, so it stands out in logcat. */
export const TAG = '[SUPERDIGEST]';

export const debugLog = (...args: unknown[]): void => {
  if (typeof __DEV__ !== 'undefined' && __DEV__ === false) {
    return;
  }
  console.log(...args);
};

export const infoLog = (...args: unknown[]): void => {
  console.warn(...args);
};
