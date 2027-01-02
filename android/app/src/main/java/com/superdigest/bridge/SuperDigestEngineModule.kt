package com.superdigest.bridge

import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.superdigest.engine.AtomicWrite
import com.superdigest.engine.BackupFormatException
import com.superdigest.engine.DigestEngine
import com.superdigest.engine.ProgressListener
import java.io.File
import java.io.IOException

/**
 * RN bridge to the native [DigestEngine]. Thin by design: it marshals calls and
 * results across the bridge (via [EngineMarshal]) and holds no logic of its own,
 * so it runs on the device and is excluded from the Kotlin coverage gate. All
 * engine work stays in native Kotlin for speed; JS only presents the results.
 *
 * The user's link decisions and theme choices (custom names, pins) persist in
 * the plugin's own private storage (filesDir, no permission needed), reloaded
 * when the module is created and saved on every change, so they survive a
 * restart.
 *
 * Exposes one @ReactMethod per engine call, so its function count mirrors the
 * engine's surface rather than signalling an overloaded class.
 */
@Suppress("TooManyFunctions")
class SuperDigestEngineModule(
    reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    private val engine = DigestEngine()

    init {
        restore(File(reactApplicationContext.filesDir, LINKS_FILE)) { engine.links.load(it) }
        restore(File(reactApplicationContext.filesDir, THEMES_FILE)) { engine.themeChoices.load(it) }
        restore(File(reactApplicationContext.filesDir, CUSTOM_FILE)) { engine.customThemes.load(it) }
        restore(File(reactApplicationContext.filesDir, HIDDEN_FILE)) { engine.hidden.load(it) }
        restore(File(reactApplicationContext.filesDir, KEYWORDS_FILE)) { engine.digestKeywords.load(it) }
        restore(File(reactApplicationContext.filesDir, AMBIGUOUS_FILE)) { engine.ambiguousBaseIds.load(it) }
        engine.setProgressListener(
            ProgressListener { progress ->
                reactApplicationContext
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(PROGRESS_EVENT, EngineMarshal.progress(progress))
            },
        )
    }

    /**
     * Required by React Native's NativeEventEmitter on the JS side. No bookkeeping
     * is needed here (the single progress listener is always attached), so these
     * are no-ops that only keep the emitter from warning about a missing contract.
     */
    @ReactMethod
    @Suppress("UnusedParameter")
    fun addListener(eventName: String) {
        // Intentionally empty: the parameter is part of the RN emitter contract.
    }

    @ReactMethod
    @Suppress("UnusedParameter")
    fun removeListeners(count: Double) {
        // Intentionally empty: the parameter is part of the RN emitter contract.
    }

    /**
     * Loads a persisted decisions file, deleting it when it cannot be read or
     * parsed (a write cut short by a power loss, say) so a corrupt file degrades to
     * "no decisions" and self-heals on the next write, rather than failing the
     * module's construction and taking the whole plugin down with it.
     */
    private fun restore(
        file: File,
        load: (String) -> Boolean,
    ) {
        if (!file.exists()) return
        val ok =
            try {
                load(file.readText())
            } catch (ignored: IOException) {
                false
            }
        if (!ok) file.delete()
    }

    /**
     * Reinstalls the themes saved by the last run when they still match the
     * current digests, so a relaunch skips the clustering rebuild (the dominant
     * cost of a load). A snapshot that no longer matches, or one left corrupt by a
     * power loss, is rejected, and the next themes() call rebuilds and overwrites it.
     * The rejected file is left in place until then: it is what the user's renames and
     * pins are carried over from, so losing it to an early exit would lose them.
     * Called right after a load, when the current digests are known.
     * Returns true when a matching snapshot was reused (so clustering is skipped),
     * false when there was none or it was rejected.
     */
    private fun restoreClusterSnapshot(): Boolean {
        val file = File(reactApplicationContext.filesDir, CLUSTERS_FILE)
        if (!file.exists()) return false
        return try {
            engine.restoreClusters(file.readText())
        } catch (ignored: IOException) {
            false
        }
    }

    /**
     * One diagnostic line per live refresh, counts and outcomes only and never any
     * digest text, so an on-device trace can tell a cold reopen (a fresh engine
     * instance, so always a rebuild) from an unexpected rebuild in a still-running
     * engine, and can follow a lead: whether the same ids merely arrived in a
     * different order (orderChanged is strictly that, not a proof of the
     * tied-timestamp sort, since an edit can re-sort a digest too), and whether the
     * saved themes were reused so clustering was skipped. The procedure in
     * docs/diagnostics/reindex-trace.md confirms the cause before any sort
     * change.
     * The automatic refresh on mount and the manual More > Refresh both run through
     * here and the trace does not yet distinguish them; a trigger field would need
     * plumbing a source argument through refresh() if that distinction is wanted.
     */
    private fun logRefreshTrace(
        outcome: DigestEngine.LoadOutcome,
        snapshotHit: Boolean,
    ) {
        Log.i(
            TRACE_TAG,
            "refresh engine=${Integer.toHexString(System.identityHashCode(engine))} " +
                "count=${outcome.digestCount} rebuilt=${outcome.rebuilt} " +
                "orderChanged=${outcome.orderChanged} snapshotHit=$snapshotHit",
        )
    }

    /**
     * Saves the themes once they have been freshly computed, so the next launch
     * can reload them. Does nothing when the cache was itself restored from a
     * snapshot or is empty. Writes to a temporary file and atomically renames it
     * over the snapshot, so a reader never sees a half-written file, and marks the
     * clusters persisted only once that succeeds, so a failed write leaves the
     * computed clusters in memory and is retried rather than silently lost. Never
     * fails the call: the only cost of a failure is a rebuild next launch. Theme
     * choices that moved with the new clusters are saved first, and the old snapshot is
     * kept when that fails, so the move can be worked out again.
     */
    private fun persistClusters() {
        if (!persistMovedThemeChoices() || !engine.clustersNeedPersist()) return
        val file = File(reactApplicationContext.filesDir, CLUSTERS_FILE)
        val temp = File(reactApplicationContext.filesDir, "$CLUSTERS_FILE.tmp")
        try {
            temp.writeText(engine.clusterSnapshot())
            if (temp.renameTo(file)) {
                engine.markClustersPersisted()
            } else {
                temp.delete()
            }
        } catch (ignored: IOException) {
            temp.delete()
        }
    }

    /** Saves the theme choices if a reclustering re-keyed them; false only when the write failed. */
    private fun persistMovedThemeChoices(): Boolean {
        if (!engine.themeChoicesNeedPersist()) return true
        val saved = AtomicWrite.write(File(reactApplicationContext.filesDir, THEMES_FILE), engine.themeChoices.toJson())
        if (saved) engine.markThemeChoicesPersisted()
        return saved
    }

    /**
     * Saves the set of known-ambiguous key-less base ids after a load that learned a
     * new one, so the "once ambiguous, never handed out bare again" rule survives a
     * restart. Writes to a temp file and atomically renames it over the target, and
     * marks the set persisted only once that succeeds, so a failed write is retried
     * on the next load rather than silently lost. Does nothing when nothing changed.
     * Never fails the call: the only cost of a failure is relearning the ambiguity
     * the next time the colliding digests are seen together.
     */
    private fun persistAmbiguousBaseIds() {
        if (!engine.ambiguousBaseIdsNeedPersist()) return
        val file = File(reactApplicationContext.filesDir, AMBIGUOUS_FILE)
        val temp = File(reactApplicationContext.filesDir, "$AMBIGUOUS_FILE.tmp")
        try {
            temp.writeText(engine.ambiguousBaseIds.toJson())
            if (temp.renameTo(file)) {
                engine.markAmbiguousBaseIdsPersisted()
            } else {
                temp.delete()
            }
        } catch (ignored: IOException) {
            temp.delete()
        }
    }

    /**
     * Writes the custom themes to the plugin's private storage so they survive a
     * restart, atomically (a temp file renamed over the target) so an interrupted
     * write never truncates the live file and wipes the collection. Returns whether
     * the save reached disk: unlike the best-effort cluster and ambiguous-id saves,
     * a custom-theme edit is the user's own data, so the caller rejects the bridge
     * call on a false rather than losing the edit silently.
     */
    private fun persistCustomThemes(json: String): Boolean = AtomicWrite.write(File(reactApplicationContext.filesDir, CUSTOM_FILE), json)

    /**
     * Run [mutate] on the custom themes and persist the result atomically. On a
     * failed write the store is rolled back ([CustomThemes.saveOrRollback]) and the
     * promise is rejected, so a failed edit is undone rather than left in memory to
     * ride out on a later successful save, and the UI can tell the user nothing was
     * saved.
     */
    private fun saveCustomThemes(
        promise: Promise,
        mutate: () -> Any?,
    ) {
        val result = engine.customThemes.saveOrRollback(::persistCustomThemes, mutate)
        if (result.saved) {
            promise.resolve(result.value)
        } else {
            promise.reject("E_PERSIST_CUSTOM_THEMES", "Could not save the custom themes")
        }
    }

    /**
     * Run a digest-removal [mutate] (an [engine] call that changes [DigestEngine.hidden]
     * and re-derives the working set) and persist the store atomically. On a failed
     * write the store is rolled back to the snapshot and the working set re-derived,
     * so a failed removal leaves nothing hidden in memory, and the promise is rejected
     * so the UI can say so. The rebuild [mutate] already triggered is cheap and runs
     * at most twice only on the rare write failure.
     */
    private fun saveHidden(
        promise: Promise,
        mutate: () -> Unit,
    ) {
        val snapshot = engine.hidden.toJson()
        mutate()
        if (AtomicWrite.write(File(reactApplicationContext.filesDir, HIDDEN_FILE), engine.hidden.toJson())) {
            promise.resolve(null)
        } else {
            engine.hidden.load(snapshot)
            engine.reapplyUserData()
            promise.reject("E_PERSIST_HIDDEN", "Could not save the removed digests")
        }
    }

    /**
     * Run a keyword [mutate] (an [engine] call that changes [DigestEngine.digestKeywords]
     * and re-derives the working set) and persist the store atomically, rolling back and
     * re-deriving on a failed write exactly as [saveHidden] does.
     */
    private fun saveKeywords(
        promise: Promise,
        mutate: () -> Unit,
    ) {
        val snapshot = engine.digestKeywords.toJson()
        mutate()
        if (AtomicWrite.write(File(reactApplicationContext.filesDir, KEYWORDS_FILE), engine.digestKeywords.toJson())) {
            promise.resolve(null)
        } else {
            engine.digestKeywords.load(snapshot)
            engine.reapplyUserData()
            promise.reject("E_PERSIST_KEYWORDS", "Could not save the keyword")
        }
    }

    /** The non-null strings of a JS array, in order: how a selection of digest ids crosses the bridge. */
    private fun stringList(array: ReadableArray): List<String> {
        val out = ArrayList<String>(array.size())
        for (i in 0 until array.size()) {
            array.getString(i)?.let { out.add(it) }
        }
        return out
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
            val count = engine.importBackup(File(path).readBytes())
            restoreClusterSnapshot()
            persistAmbiguousBaseIds()
            promise.resolve(count)
        } catch (error: IOException) {
            promise.reject(ERR_IMPORT, error)
        } catch (error: BackupFormatException) {
            promise.reject(ERR_IMPORT, error)
        }
    }

    /**
     * Reads the live Digest collection from the Knowledge content provider and
     * makes it current; resolves the count. Rejects when the provider is
     * unavailable (older firmware, or permission withheld) so JS can fall back
     * to importing a backup.
     */
    @ReactMethod
    fun refresh(promise: Promise) {
        try {
            val digests = KnowledgeProvider.read(reactApplicationContext.contentResolver)
            val outcome = engine.load(digests)
            val snapshotHit = restoreClusterSnapshot()
            persistAmbiguousBaseIds()
            logRefreshTrace(outcome, snapshotHit)
            // The engine's count, not the raw row count: load collapses any repeated
            // id, so this matches what a backup import of the same data would report.
            promise.resolve(outcome.digestCount)
        } catch (error: SecurityException) {
            promise.reject(ERR_PROVIDER, error)
        } catch (error: IllegalArgumentException) {
            promise.reject(ERR_PROVIDER, error)
        } catch (error: IllegalStateException) {
            // A null cursor from the provider: a failure, so JS falls back to a
            // backup rather than treating it as an empty live collection.
            promise.reject(ERR_PROVIDER, error)
        } catch (error: android.database.SQLException) {
            promise.reject(ERR_PROVIDER, error)
        }
    }

    /** Resolves the digests currently held, in import order. */
    @ReactMethod
    fun all(promise: Promise) {
        promise.resolve(EngineMarshal.digests(engine.all()))
    }

    /** Resolves a spread of older digests to rediscover, up to [count]. */
    @ReactMethod
    fun rediscover(
        count: Int,
        promise: Promise,
    ) {
        promise.resolve(EngineMarshal.digests(engine.rediscover(count)))
    }

    /** Resolves up to [count] cloze-deletion flashcards for active recall. */
    @ReactMethod
    fun flashcards(
        count: Int,
        promise: Promise,
    ) {
        promise.resolve(EngineMarshal.flashcards(engine.flashcards(count)))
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
        persistClusters()
    }

    /** Resolves every theme, pinned first then biggest, each with its signature and pin state. */
    @ReactMethod
    fun themes(promise: Promise) {
        promise.resolve(EngineMarshal.themeViews(engine.themeViews()))
        persistClusters()
    }

    /**
     * Sets a custom name for the theme with [signature] (a blank name clears it),
     * persists the choice, and resolves.
     */
    @ReactMethod
    fun renameTheme(
        signature: String,
        name: String,
        promise: Promise,
    ) {
        engine.themeChoices.rename(signature, name)
        File(reactApplicationContext.filesDir, THEMES_FILE).writeText(engine.themeChoices.toJson())
        promise.resolve(null)
    }

    /** Pins or unpins the theme with [signature], persists the choice, and resolves. */
    @ReactMethod
    fun pinTheme(
        signature: String,
        pin: Boolean,
        promise: Promise,
    ) {
        engine.themeChoices.pin(signature, pin)
        File(reactApplicationContext.filesDir, THEMES_FILE).writeText(engine.themeChoices.toJson())
        promise.resolve(null)
    }

    /** Merges the themes with signatures [a] and [b] into one, persists it, and resolves. */
    @ReactMethod
    fun mergeThemes(
        a: String,
        b: String,
        promise: Promise,
    ) {
        engine.themeChoices.merge(a, b)
        File(reactApplicationContext.filesDir, THEMES_FILE).writeText(engine.themeChoices.toJson())
        promise.resolve(null)
    }

    /** Breaks up the merge group that contains [signature], persists it, and resolves. */
    @ReactMethod
    fun unmergeTheme(
        signature: String,
        promise: Promise,
    ) {
        engine.themeChoices.unmerge(signature)
        File(reactApplicationContext.filesDir, THEMES_FILE).writeText(engine.themeChoices.toJson())
        promise.resolve(null)
    }

    /** Creates a custom theme named [name], persists it, and resolves its new id. */
    @ReactMethod
    fun createCustomTheme(
        name: String,
        promise: Promise,
    ) {
        saveCustomThemes(promise) { engine.createCustomTheme(name) }
    }

    /**
     * Creates a manual theme named [name] with [digestId] already in it as one
     * atomic save, persists it, and resolves the new id. One write, so a failed save
     * leaves neither the theme nor its first member behind.
     */
    @ReactMethod
    fun createCustomThemeWith(
        name: String,
        digestId: String,
        promise: Promise,
    ) {
        saveCustomThemes(promise) { engine.createCustomThemeWith(name, digestId) }
    }

    /** Creates a saved-search theme named [name] for [query], persists it, and resolves its id. */
    @ReactMethod
    fun createSearchTheme(
        name: String,
        query: String,
        promise: Promise,
    ) {
        saveCustomThemes(promise) { engine.createSearchTheme(name, query) }
    }

    /** Renames the custom theme [id], persists it, and resolves. */
    @ReactMethod
    fun renameCustomTheme(
        id: String,
        name: String,
        promise: Promise,
    ) {
        saveCustomThemes(promise) {
            engine.renameCustomTheme(id, name)
            null
        }
    }

    /** Deletes the custom theme [id], persists it, and resolves. */
    @ReactMethod
    fun deleteCustomTheme(
        id: String,
        promise: Promise,
    ) {
        saveCustomThemes(promise) {
            engine.deleteCustomTheme(id)
            null
        }
    }

    /** Adds digest [digestId] to custom theme [id], persists it, and resolves. */
    @ReactMethod
    fun addToCustomTheme(
        id: String,
        digestId: String,
        promise: Promise,
    ) {
        saveCustomThemes(promise) {
            engine.addToCustomTheme(id, digestId)
            null
        }
    }

    /** Removes digest [digestId] from custom theme [id], persists it, and resolves. */
    @ReactMethod
    fun removeFromCustomTheme(
        id: String,
        digestId: String,
        promise: Promise,
    ) {
        saveCustomThemes(promise) {
            engine.removeFromCustomTheme(id, digestId)
            null
        }
    }

    /** Adds every digest in [digestIds] to custom theme [id] in one write, and resolves. */
    @ReactMethod
    fun addManyToCustomTheme(
        id: String,
        digestIds: ReadableArray,
        promise: Promise,
    ) {
        saveCustomThemes(promise) {
            engine.addManyToCustomTheme(id, stringList(digestIds))
            null
        }
    }

    /**
     * Creates a manual theme named [name] with every digest in [digestIds] already in it
     * as one atomic save, and resolves the new id. One write, so a failed save leaves
     * neither the theme nor any of its members behind.
     */
    @ReactMethod
    fun createCustomThemeWithMany(
        name: String,
        digestIds: ReadableArray,
        promise: Promise,
    ) {
        saveCustomThemes(promise) { engine.createCustomThemeWithMany(name, stringList(digestIds)) }
    }

    /** Removes digest [id] from SuperDigest (a reversible soft delete), persists it, and resolves. */
    @ReactMethod
    fun hideDigest(
        id: String,
        promise: Promise,
    ) {
        saveHidden(promise) { engine.hide(id) }
    }

    /** Restores a removed digest [id], persists it, and resolves. */
    @ReactMethod
    fun unhideDigest(
        id: String,
        promise: Promise,
    ) {
        saveHidden(promise) { engine.unhide(id) }
    }

    /** Removes every digest in [ids] from SuperDigest in one write (reversible), and resolves. */
    @ReactMethod
    fun hideDigests(
        ids: ReadableArray,
        promise: Promise,
    ) {
        saveHidden(promise) { engine.hideMany(stringList(ids)) }
    }

    /** Restores every digest in [ids] in one write, and resolves. */
    @ReactMethod
    fun unhideDigests(
        ids: ReadableArray,
        promise: Promise,
    ) {
        saveHidden(promise) { engine.unhideMany(stringList(ids)) }
    }

    /** Adds the user keyword [keyword] to digest [id], persists it, and resolves. */
    @ReactMethod
    fun addKeyword(
        id: String,
        keyword: String,
        promise: Promise,
    ) {
        saveKeywords(promise) { engine.addKeyword(id, keyword) }
    }

    /** Removes the user keyword [keyword] from digest [id], persists it, and resolves. */
    @ReactMethod
    fun removeKeyword(
        id: String,
        keyword: String,
        promise: Promise,
    ) {
        saveKeywords(promise) { engine.removeKeyword(id, keyword) }
    }

    /** Adds the user keyword [keyword] to every digest in [ids] in one write, and resolves. */
    @ReactMethod
    fun addKeywordToMany(
        ids: ReadableArray,
        keyword: String,
        promise: Promise,
    ) {
        saveKeywords(promise) { engine.addKeywordToMany(stringList(ids), keyword) }
    }

    /** Resolves the knowledge graph: themes and the cross-theme connections between them. */
    @ReactMethod
    fun themeGraph(promise: Promise) {
        promise.resolve(EngineMarshal.themeGraph(engine.themeGraph()))
        persistClusters()
    }

    /**
     * Records the user's decision on a link between two digests, confirming it
     * when [approve] and dismissing it otherwise, and persists the decisions to
     * the plugin's private storage so they survive a restart.
     */
    @ReactMethod
    fun decideLink(
        a: String,
        b: String,
        approve: Boolean,
        promise: Promise,
    ) {
        if (approve) engine.links.approve(a, b) else engine.links.reject(a, b)
        File(reactApplicationContext.filesDir, LINKS_FILE).writeText(engine.links.toJson())
        promise.resolve(null)
    }

    /**
     * Confirms the link between [a] and [b] and gives it a semantic [type]
     * ("Supports", "Contrasts with" and the like; a blank type clears it),
     * persists the decisions, and resolves.
     */
    @ReactMethod
    fun setLinkType(
        a: String,
        b: String,
        type: String,
        promise: Promise,
    ) {
        engine.links.setType(a, b, type)
        File(reactApplicationContext.filesDir, LINKS_FILE).writeText(engine.links.toJson())
        promise.resolve(null)
    }

    /**
     * Writes the current digests to a portable file the user owns, Markdown when
     * [asMarkdown] (for Obsidian, Logseq and the like) and JSON otherwise, in the
     * plugin's external files directory (no permission needed, visible to a file
     * manager); resolves the file's absolute path.
     */
    @ReactMethod
    fun export(
        asMarkdown: Boolean,
        promise: Promise,
    ) {
        try {
            val dir = File(reactApplicationContext.getExternalFilesDir(null), EXPORT_DIR)
            dir.mkdirs()
            val file = File(dir, if (asMarkdown) EXPORT_MD else EXPORT_JSON)
            file.writeText(engine.export(asMarkdown))
            promise.resolve(file.absolutePath)
        } catch (error: IOException) {
            promise.reject(ERR_EXPORT, error)
        }
    }

    /** Writes the research document and resolves its path. */
    @ReactMethod
    fun exportResearch(promise: Promise) {
        try {
            val dir = File(reactApplicationContext.getExternalFilesDir(null), EXPORT_DIR)
            dir.mkdirs()
            val file = File(dir, EXPORT_RESEARCH)
            file.writeText(engine.exportResearch())
            promise.resolve(file.absolutePath)
        } catch (error: IOException) {
            promise.reject(ERR_EXPORT, error)
        }
    }

    /**
     * Resolves true once the user has seen the help overlay in this install. The
     * marker lives in the plugin's own install directory [dir], which the plugin
     * host replaces on every (re)install, so a new build shows the tour again
     * (the same approach as sn-canvas). It falls back to private storage when the
     * directory is unknown.
     */
    @ReactMethod
    fun helpSeen(
        dir: String?,
        promise: Promise,
    ) {
        promise.resolve(helpMarker(dir).exists())
    }

    /** Records that the user has seen the help overlay for this install. */
    @ReactMethod
    fun markHelpSeen(
        dir: String?,
        promise: Promise,
    ) {
        val marker = helpMarker(dir)
        marker.parentFile?.mkdirs()
        marker.writeText("seen")
        promise.resolve(null)
    }

    private fun helpMarker(dir: String?): File =
        if (dir.isNullOrBlank()) {
            File(reactApplicationContext.filesDir, HELP_FILE)
        } else {
            File(dir, HELP_FILE)
        }

    companion object {
        const val NAME = "SuperDigestEngine"
        const val PROGRESS_EVENT = "SuperDigestProgress"

        // The logcat tag the refresh trace carries. It shares the SUPERDIGEST stem
        // with the JS side's TAG ("[SUPERDIGEST]") in src/diagnostics/log.ts, so
        // `adb logcat | grep SUPERDIGEST` catches both the native and the JS lines.
        private const val TRACE_TAG = "SUPERDIGEST"
        private const val LINKS_FILE = "link-decisions.json"
        private const val THEMES_FILE = "theme-decisions.json"
        private const val CUSTOM_FILE = "custom-themes.json"
        private const val HIDDEN_FILE = "hidden-digests.json"
        private const val KEYWORDS_FILE = "digest-keywords.json"
        private const val AMBIGUOUS_FILE = "ambiguous-ids.json"
        private const val CLUSTERS_FILE = "cluster-snapshot.json"
        private const val HELP_FILE = "help-seen"
        private const val EXPORT_DIR = "export"
        private const val EXPORT_MD = "superdigest-export.md"
        private const val EXPORT_JSON = "superdigest-export.json"
        private const val EXPORT_RESEARCH = "superdigest-research.md"
        private const val ERR_IMPORT = "E_IMPORT"
        private const val ERR_PROVIDER = "E_PROVIDER"
        private const val ERR_EXPORT = "E_EXPORT"
    }
}
