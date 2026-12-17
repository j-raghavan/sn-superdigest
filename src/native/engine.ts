import {NativeModules} from 'react-native';

// Thin typed handle to the native DigestEngine (Kotlin). The engine does the
// work; this only shapes the bridge call. Device-only (the native module is
// absent under the test renderer), so it is excluded from JS coverage.

export type EngineStatus = {version: number; digestCount: number};

type SuperDigestEngineNative = {
  getStatus(): Promise<EngineStatus>;
};

const native = NativeModules.SuperDigestEngine as SuperDigestEngineNative;

export const engine = {
  getStatus: (): Promise<EngineStatus> => native.getStatus(),
};
