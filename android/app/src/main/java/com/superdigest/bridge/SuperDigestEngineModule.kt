package com.superdigest.bridge

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.superdigest.engine.DigestEngine

/**
 * RN bridge to the native [DigestEngine]. Thin by design: it marshals calls and
 * results across the bridge and holds no logic of its own, so it runs on the
 * device and is excluded from the Kotlin coverage gate. All engine work stays
 * in native Kotlin for speed; JS only presents the results.
 */
class SuperDigestEngineModule(
    reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    private val engine = DigestEngine()

    override fun getName(): String = NAME

    /** Resolves the current engine status: schema version and digest count. */
    @ReactMethod
    fun getStatus(promise: Promise) {
        val status = engine.status()
        val map: WritableMap = Arguments.createMap()
        map.putInt("version", status.version)
        map.putInt("digestCount", status.digestCount)
        promise.resolve(map)
    }

    companion object {
        const val NAME = "SuperDigestEngine"
    }
}
