import {NativeModules} from 'react-native';

// Thin typed handle to the native DigestEngine (Kotlin). The engine does the
// work; this only shapes the bridge call. The native module is absent under the
// test renderer, so engine.test.ts mocks it to pin the JS side of the
// version/digestCount contract; the Kotlin marshalling is verified on the device.

export type EngineStatus = {version: number; digestCount: number};

type SuperDigestEngineNative = {
  getStatus(): Promise<EngineStatus>;
};

const native = NativeModules.SuperDigestEngine as SuperDigestEngineNative;

export const engine = {
  getStatus: (): Promise<EngineStatus> => native.getStatus(),
};
