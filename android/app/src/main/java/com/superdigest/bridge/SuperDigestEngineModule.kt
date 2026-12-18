package com.superdigest.bridge

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.superdigest.engine.BackupFormatException
import com.superdigest.engine.DigestEngine
import java.io.File
import java.io.IOException

/**
 * RN bridge to the native [DigestEngine]. Thin by design: it marshals calls and
 * results across the bridge (via [EngineMarshal]) and holds no logic of its own,
 * so it runs on the device and is excluded from the Kotlin coverage gate. All
 * engine work stays in native Kotlin for speed; JS only presents the results.
 *
 * The user's link decisions persist in the plugin's own private storage
 * (filesDir, no permission needed), reloaded when the module is created and
 * saved on every approve/reject, so confirmed and dismissed links survive a
 * restart.
 */
class SuperDigestEngineModule(
    reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    private val engine = DigestEngine()

    init {
        val file = File(reactApplicationContext.filesDir, LINKS_FILE)
        if (file.exists()) {
            engine.links.load(file.readText())
        }
    }

    override fun getName(): String = NAME

    /** Resolves the current engine status: schema version and digest count. */
    @ReactMethod
    fun getStatus(promise: Promise) {
        promise.resolve(EngineMarshal.status(engine.status()))
    }

    /** Reads the Digest backup at [path] and makes its digests current; resolves the count. */
    @ReactMethod
    fun importBackup(
        path: String,
        promise: Promise,
    ) {
        try {
            promise.resolve(engine.importBackup(File(path).readBytes()))
        } catch (error: IOException) {
            promise.reject(ERR_IMPORT, error)
        } catch (error: BackupFormatException) {
            promise.reject(ERR_IMPORT, error)
        }
    }

    /** Resolves the digests currently held, in import order. */
    @ReactMethod
    fun all(promise: Promise) {
        promise.resolve(EngineMarshal.digests(engine.all()))
    }

    /** Resolves the best search matches for [query], up to [limit]. */
    @ReactMethod
    fun search(
        query: String,
        limit: Int,
        promise: Promise,
    ) {
        promise.resolve(EngineMarshal.searchResults(engine.search(query, limit)))
    }

    /** Resolves the nearest neighbours of the digest with [id], up to [limit]. */
    @ReactMethod
    fun related(
        id: String,
        limit: Int,
        promise: Promise,
    ) {
        val digest = engine.all().firstOrNull { it.id == id }
        if (digest == null) {
            promise.resolve(Arguments.createArray())
        } else {
            promise.resolve(EngineMarshal.neighbours(engine.related(digest, limit)))
        }
    }

    /** Resolves the theme clusters placed on the knowledge map. */
    @ReactMethod
    fun map(promise: Promise) {
        promise.resolve(EngineMarshal.nodes(engine.map()))
    }

    /** Confirms a link between two digests and persists the decision. */
    @ReactMethod
    fun approveLink(
        a: String,
        b: String,
        promise: Promise,
    ) {
        engine.links.approve(a, b)
        persist()
        promise.resolve(null)
    }

    /** Dismisses a link between two digests and persists the decision. */
    @ReactMethod
    fun rejectLink(
        a: String,
        b: String,
        promise: Promise,
    ) {
        engine.links.reject(a, b)
        persist()
        promise.resolve(null)
    }

    private fun persist() {
        File(reactApplicationContext.filesDir, LINKS_FILE).writeText(engine.links.toJson())
    }

    companion object {
        const val NAME = "SuperDigestEngine"
        private const val LINKS_FILE = "link-decisions.json"
        private const val ERR_IMPORT = "E_IMPORT"
    }
}
