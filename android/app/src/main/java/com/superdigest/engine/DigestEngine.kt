package com.superdigest.engine

import java.nio.ByteBuffer
import java.security.MessageDigest

/**
 * The on-device engine that holds the imported digests and answers queries over
 * them. v0.1 starts empty; import lands here, and search, related-digests and
 * clustering build on top in later milestones. Kept free of Android and React
 * Native types so it runs fast, is unit-tested as plain Kotlin, and is reused
 * from the RN bridge.
 *
 * Digests are held in memory and indexed in a pure-Kotlin in-memory index
 * (docs/adr/0004); [importBackup] rebuilds the index and similarity model, and
 * [status], [all], [search] and [related] read from them.
 *
 * A facade with one small method per capability (status, import, search,
 * related, clusters, map, graph, export), so its function count is by design.
 */
@Suppress("TooManyFunctions")
class DigestEngine {
    private val importer = BackupImporter()

    // The digests as the two sources handed them in, with unique ids applied, before
    // the user's own overlay. [applyUserData] derives [digests] from these, so a
    // change to a user store ([hidden], [digestKeywords]) re-derives through
    // [reapply] without another read from the source.
    private var rawDigests: List<Digest> = emptyList()
    private var digests: List<Digest> = emptyList()
    private var index: DigestIndex = DigestIndex(emptyList())
    private var similarity: DigestSimilarity = DigestSimilarity(emptyList())

    // Clustering is pure for a given digest set and threshold but costly (the
    // dominant cost over similarity and the full-text index), and both the map
    // and the theme graph build on it, so the result is memoized here and only
    // recomputed when the digests change (via [load]) or the threshold differs.
    private var clusterThreshold: Double? = null
    private var clusterCache: List<Cluster> = emptyList()

    // Whether any digests have been loaded yet, so the very first load always
    // builds (even of nothing) rather than matching the empty initial state.
    private var hasLoaded = false

    // False once the current clusters are known to be saved to a snapshot (just
    // restored from one, or just written to one), true after a fresh clustering
    // that has not been persisted yet, so the bridge knows when a save is worth
    // doing and does not rewrite an unchanged cache on every themes() call.
    private var clustersPersisted = true

    // The themes from before the digests changed, or of a saved snapshot that no longer
    // applies, held until the next
    // clustering so the user's renames, pins and merges can follow them.
    private var outdatedThemes: SavedThemes? = null

    // True once such a move changed the user's theme choices and they are not yet saved.
    private var themeChoicesMoved = false

    // Optional sink for progress during load and clustering, so the UI can show
    // the user how far along a large import is. Null by default (and in tests
    // that do not care), set by the bridge to forward updates to JS.
    private var progress: ProgressListener? = null

    /** The user's confirmed and dismissed links; approve/reject and persist through this. */
    val links = LinkDecisions()

    /**
     * Key-less base ids known to be ambiguous (shared by two distinct digests). The
     * bridge loads this on start and persists it after a load that adds to it (see
     * [ambiguousBaseIdsNeedPersist]), so the "once ambiguous, never handed out bare
     * again" rule in [withUniqueIds] survives a restart, as the link decisions keyed
     * to those ids do.
     */
    val ambiguousBaseIds = AmbiguousBaseIds()

    // False once the current ambiguous-id set is known to be saved; true after a
    // load discovered a new ambiguous base id that has not been written yet, so the
    // bridge persists only when there is something new.
    private var ambiguousBaseIdsPersisted = true

    /** The user's theme choices (custom names, pins); rename/pin and persist through this. */
    val themeChoices = ThemeDecisions()

    /**
     * The digests the user has removed from SuperDigest (a soft delete). [applyUserData]
     * leaves these out of the working set; the device's own collection is never
     * touched, so a removal is always reversible. Mutate through [hide]/[unhide] and
     * persist through the bridge.
     */
    val hidden = HiddenDigests()

    /**
     * The keywords the user has added to digests. [applyUserData] attaches them so
     * they ride into search and show on the digest. Mutate through [addKeyword]/
     * [removeKeyword] and persist through the bridge.
     */
    val digestKeywords = DigestKeywords()

    /**
     * The themes the user created and fills themselves. [themeViews] overlays these
     * on the clustered result. The bridge persists the store after each change
     * (these are user actions, like a rename), so no dirty flag is kept here.
     */
    val customThemes = CustomThemes()

    /** A point-in-time summary of what the engine holds, for the UI's status line. */
    data class Status(
        val version: Int,
        val digestCount: Int,
    )

    /**
     * What a [load] did, for the bridge's diagnostic trace only (never for UI
     * logic): how many digests are now held, whether the load rebuilt the index
     * and similarity model (false when the identical collection was reloaded and
     * the work was skipped), and whether the same ids came back in a different
     * order. That last flag is strictly an id-order change: a provider returning
     * the same rows with an unstable sort (tied modification times with no
     * tie-breaker) causes it, but so does a legitimate re-sort, such as an edited
     * digest moving up a newest-first list, so it does not by itself prove a
     * tied-timestamp cause. A device trace uses it as a lead, then confirms the
     * records were otherwise unchanged before blaming the sort. Counts and
     * booleans only, so a line logged from it carries no digest text.
     */
    data class LoadOutcome(
        val digestCount: Int,
        val rebuilt: Boolean,
        val orderChanged: Boolean,
    )

    fun status(): Status = Status(version = SCHEMA_VERSION, digestCount = digests.size)

    /** Route progress updates to [listener] (null to stop); set once by the bridge. */
    fun setProgressListener(listener: ProgressListener?) {
        progress = listener
    }

    /**
     * Parse a Digest backup (`.snbak` bytes) and make its digests the engine's
     * current set, returning how many were imported. Throws
     * [BackupFormatException] when the backup holds no digest data.
     */
    fun importBackup(backup: ByteArray): Int {
        load(importer.import(backup))
        return digests.size
    }

    /**
     * Make [digests] the engine's current set and rebuild the index and
     * similarity model. The adapter seam (docs/adr/0001): the `.snbak` importer
     * and the live Digest provider both end here, so everything downstream reads
     * one normalized model whatever the source.
     */
    fun load(incoming: List<Digest>): LoadOutcome {
        // Give every digest a unique id before anything else, so the two sources that
        // reach this seam agree on the count and nothing downstream is handed a
        // duplicate id. Exact duplicates collapse; two distinct digests that collide
        // on an id are both kept, each given a content-derived id, so no record is lost.
        val ambiguousBefore = ambiguousBaseIds.size
        val raw = incoming.withUniqueIds(ambiguousBaseIds)
        // A newly discovered ambiguous base id has to be persisted even when the
        // digest set is otherwise unchanged below, so note it now, before the
        // early return.
        if (ambiguousBaseIds.size != ambiguousBefore) ambiguousBaseIdsPersisted = false
        // The working set is the raw digests with the user's overlay applied (hidden
        // removed, keywords attached), and that is what everything downstream reads.
        val derived = applyUserData(raw)
        // Structural equality over the data-class digests is the one test for
        // "unchanged", content and order included, so a reload of the identical
        // collection skips the costly index, similarity and clustering rebuild
        // while any change at all (even one with the same timestamps, or only a
        // reorder, which the order-dependent clusterer treats as different) does
        // rebuild. A copy is stored so a caller mutating its list later cannot make
        // this comparison lie. rawDigests is refreshed either way, so a later
        // [reapply] re-derives from the current source even after a skipped rebuild.
        if (hasLoaded && this.digests == derived) {
            rawDigests = raw.toList()
            return LoadOutcome(digestCount = this.digests.size, rebuilt = false, orderChanged = false)
        }
        // Worked out before the swap, while this.digests is still the old set: the
        // reason the rebuild is happening, for the trace (not for any decision).
        val orderChanged = isReorderOf(this.digests, derived)
        rawDigests = raw.toList()
        rebuild(derived)
        return LoadOutcome(digestCount = this.digests.size, rebuilt = true, orderChanged = orderChanged)
    }

    // The raw digests with the user's overlay applied: the ones they removed are
    // dropped, and each surviving digest carries the keywords they added to it. Pure
    // and cheap; the costly rebuild of the index, similarity model and clusters is
    // done by [rebuild] only when the result actually differs.
    private fun applyUserData(raw: List<Digest>): List<Digest> =
        raw
            .asSequence()
            .filterNot { hidden.contains(it.id) }
            .map { digest ->
                val keywords = digestKeywords.of(digest.id)
                if (keywords.isEmpty()) digest else digest.copy(keywords = keywords)
            }.toList()

    // Swap in [derived] as the working set and rebuild everything that reads it. The
    // one place the index, similarity model and cluster cache are replaced, shared by
    // [load] and [reapply] so they can never drift.
    private fun rebuild(derived: List<Digest>) {
        progress?.onProgress(Progress(ProgressPhase.READING, 0, 0))
        digests = derived.toList()
        index = DigestIndex(digests)
        similarity = DigestSimilarity(digests)
        // Removing a digest can shift a theme's keywords too, so its edits follow it here
        // as they do across a relaunch.
        if (clusterCache.isNotEmpty()) outdatedThemes = SavedThemes(themeChoices.alignedTo, clusterCache.map { it.saved() })
        clusterThreshold = null
        clusterCache = emptyList()
        clustersPersisted = true
        hasLoaded = true
    }

    /**
     * Re-derive the working set from the unchanged source after a user store changed,
     * rebuilding only when the result differs (hiding a digest, or adding its first
     * keyword, does; adding a keyword the digest already had does not). Nothing loaded
     * yet means there is nothing to re-derive. Public so the bridge can call it after
     * rolling a store back on a failed write, to re-sync the working set.
     */
    fun reapplyUserData() {
        if (!hasLoaded) return
        val derived = applyUserData(rawDigests)
        if (digests == derived) return
        rebuild(derived)
    }

    /** Remove digest [id] from SuperDigest (reversible); re-derives the working set. */
    fun hide(id: String) {
        hidden.hide(id)
        reapplyUserData()
    }

    /** Restore a removed digest [id]; re-derives the working set. */
    fun unhide(id: String) {
        hidden.unhide(id)
        reapplyUserData()
    }

    /** Add the user keyword [keyword] to digest [id]; re-derives so search picks it up. */
    fun addKeyword(
        id: String,
        keyword: String,
    ) {
        digestKeywords.add(id, keyword)
        reapplyUserData()
    }

    /** Remove the user keyword [keyword] from digest [id]; re-derives the working set. */
    fun removeKeyword(
        id: String,
        keyword: String,
    ) {
        digestKeywords.remove(id, keyword)
        reapplyUserData()
    }

    /**
     * Remove every digest in [ids] from SuperDigest (reversible); re-derives the working
     * set once for the whole batch rather than once per id, so a multi-select removal is
     * one clustering rebuild, not one each.
     */
    fun hideMany(ids: List<String>) {
        ids.forEach { hidden.hide(it) }
        reapplyUserData()
    }

    /** Restore every digest in [ids]; re-derives the working set once for the batch. */
    fun unhideMany(ids: List<String>) {
        ids.forEach { hidden.unhide(it) }
        reapplyUserData()
    }

    /** Add the user keyword [keyword] to every digest in [ids]; re-derives once for the batch. */
    fun addKeywordToMany(
        ids: List<String>,
        keyword: String,
    ) {
        ids.forEach { digestKeywords.add(it, keyword) }
        reapplyUserData()
    }

    // True when [incoming] holds the same digest ids as [previous] (the same
    // multiset) but in a different order. Strictly an id-order change, not a claim
    // about why: an unstable provider sort produces it, but so does a legitimate
    // re-sort (an edited digest moving up a newest-first list), and a combined
    // reorder-and-edit also reads as a reorder. A first load (empty previous), an
    // add and a removal are all not reorders. The trace treats it as a lead to the
    // tied-timestamp reshuffle, not a proof of it.
    private fun isReorderOf(
        previous: List<Digest>,
        incoming: List<Digest>,
    ): Boolean {
        if (previous.size != incoming.size || previous.isEmpty()) return false
        val previousIds = previous.map { it.id }
        val incomingIds = incoming.map { it.id }
        return previousIds != incomingIds && previousIds.sorted() == incomingIds.sorted()
    }

    /** The digests currently held, in import order. */
    fun all(): List<Digest> = digests

    /** Full-text search over the imported digests, best matches first. */
    fun search(
        query: String,
        limit: Int = DigestIndex.DEFAULT_LIMIT,
    ): List<SearchResult> = index.search(query, limit)

    /**
     * The digests most similar to [digest], best first, with the user's link
     * decisions applied: rejected links are dropped, confirmed links are marked
     * and pinned to the top (even when they share no words, since the user said
     * they belong together).
     */
    fun related(
        digest: Digest,
        limit: Int = DigestSimilarity.DEFAULT_LIMIT,
    ): List<Neighbour> {
        val rejected = links.rejectedPartnersOf(digest.id)
        val approvedPartners = links.approvedPartnersOf(digest.id)
        val ranked =
            similarity
                .related(digest, limit)
                .filter { it.digest.id !in rejected }
                .map { if (it.digest.id in approvedPartners) it.copy(approved = true) else it }
                .map { it.copy(connectionType = links.typeOf(digest.id, it.digest.id)) }
        val present = ranked.mapTo(HashSet()) { it.digest.id }
        val pinned =
            approvedPartners
                .filter { it !in present }
                .mapNotNull { id -> digests.firstOrNull { it.id == id } }
                .mapNotNull { partner -> similarity.neighbourOf(digest, partner)?.copy(approved = true) }
                .map { it.copy(connectionType = links.typeOf(digest.id, it.digest.id)) }
        return pinned + ranked
    }

    /** Groups of near-duplicate digests, so repeats are shown together, not as separate links. */
    fun duplicates(threshold: Double = NearDuplicateFinder.DEFAULT_THRESHOLD): List<DuplicateGroup> =
        NearDuplicateFinder(digests, similarity, threshold).groups()

    /**
     * The imported digests clustered into themes, each labelled by its top
     * keywords. Memoized: the map and the theme graph both call this, and the
     * result is reused until the digests change or the threshold differs.
     */
    fun clusters(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): List<Cluster> {
        if (clusterThreshold != edgeThreshold) {
            clusterCache = DigestClusterer(digests, similarity, edgeThreshold, progress).cluster()
            clusterThreshold = edgeThreshold
            clustersPersisted = false
            val moves = ThemeCarryOver.moves(outdatedThemes?.themes.orEmpty(), clusterCache)
            if (themeChoices.move(moves, outdatedThemes?.key, clusterKey(edgeThreshold))) themeChoicesMoved = true
            outdatedThemes = null
        }
        return clusterCache
    }

    /**
     * Whether the user's theme choices were re-keyed to follow their themes and are not
     * saved yet. Save them before the new snapshot: the old one is what the move is
     * worked out from, so it must outlive a failed write.
     */
    fun themeChoicesNeedPersist(): Boolean = themeChoicesMoved

    /** Record that the theme choices have been saved; call only after the write succeeds. */
    fun markThemeChoicesPersisted() {
        themeChoicesMoved = false
    }

    /**
     * A key identifying the themes a given corpus produces: the schema and
     * algorithm versions, the clustering threshold, and a content fingerprint of
     * the loaded digests. A persisted snapshot is reused only when this key
     * matches, so edited content, a tuned algorithm or a different threshold all
     * force a rebuild rather than serving stale themes (see [ClusterSnapshot]).
     */
    fun clusterKey(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): String =
        "$SCHEMA_VERSION:$ALGORITHM_VERSION:$edgeThreshold:${contentFingerprint()}"

    // A fingerprint over the digests in order, each field length-prefixed, so the
    // snapshot is rebuilt whenever the content that drives clustering changes, and
    // only then (not on a mere timestamp bump). Length-prefixing binds every field
    // to its digest and to its neighbours, so neither moving content between ids
    // (id 1 and id 2 swapping text) nor reordering the collection can collide onto
    // the same key, both of which a summed hash of separate id and text hashes
    // would miss. Order is kept because the clusterer visits digests in order, so a
    // different order can cluster differently and must rebuild. SHA-256 over the
    // corpus is cheap next to the clustering it saves.
    private fun contentFingerprint(): String {
        val digest = MessageDigest.getInstance("SHA-256")

        fun put(value: String) {
            val bytes = value.toByteArray(Charsets.UTF_8)
            digest.update(ByteBuffer.allocate(Int.SIZE_BYTES).putInt(bytes.size).array())
            digest.update(bytes)
        }
        put(digests.size.toString())
        for (entry in digests) {
            put(entry.id)
            put(entry.text)
            put(entry.comment)
        }
        return digest.digest().joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }

    /**
     * A serialized snapshot of the current themes for [edgeThreshold], computing
     * them first if they are not cached. This does not mark the clusters
     * persisted: the caller calls [markClustersPersisted] only once the write to
     * disk has succeeded, so a failed write leaves [clustersNeedPersist] true and
     * the save is retried rather than silently lost.
     */
    fun clusterSnapshot(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): String =
        ClusterSnapshot.encode(clusterKey(edgeThreshold), clusters(edgeThreshold))

    /** Record that the current clusters have been saved; call only after the snapshot write succeeds. */
    fun markClustersPersisted() {
        clustersPersisted = true
    }

    /** True when [load] has learned a new ambiguous base id that is not yet written to disk. */
    fun ambiguousBaseIdsNeedPersist(): Boolean = !ambiguousBaseIdsPersisted

    /** Record that the ambiguous-id set has been saved; call only after the write succeeds. */
    fun markAmbiguousBaseIdsPersisted() {
        ambiguousBaseIdsPersisted = true
    }

    /**
     * Reinstall the themes from [serialized] when its key matches the current
     * corpus and [edgeThreshold], so a relaunch skips the clustering rebuild;
     * returns whether it did. A snapshot from a changed corpus, a tuned algorithm
     * or a different threshold is rejected, and a corrupt one degrades to a
     * rebuild, so a stale or damaged snapshot never yields wrong themes. A rejected
     * snapshot is still remembered long enough for the user's renames, pins and merges
     * to follow their themes into the rebuilt ones.
     */
    fun restoreClusters(
        serialized: String,
        edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD,
    ): Boolean {
        val restored = ClusterSnapshot.decode(serialized, clusterKey(edgeThreshold), digests.associateBy { it.id })
        if (restored == null || !coversEveryDigestOnce(restored)) {
            // Themes remembered from this session are newer than any on disk.
            outdatedThemes = outdatedThemes ?: ClusterSnapshot.savedThemes(serialized)
            return false
        }
        outdatedThemes = null
        if (themeChoices.move(emptyMap(), null, clusterKey(edgeThreshold))) themeChoicesMoved = true
        clusterCache = restored
        clusterThreshold = edgeThreshold
        clustersPersisted = true
        return true
    }

    // Clustering is a complete partition: groupByLabel puts every digest in exactly
    // one cluster. So a sound snapshot's members are every loaded digest, once. This
    // rejects a snapshot that, despite a matching key, does not cover the corpus
    // exactly (a defence against a weakened key or a hand-built file), rather than
    // showing themes that silently drop or double-count digests.
    private fun coversEveryDigestOnce(clusters: List<Cluster>): Boolean {
        val ids = HashSet<String>()
        var total = 0
        for (cluster in clusters) {
            for (member in cluster.members) {
                ids.add(member.id)
                total++
            }
        }
        return total == digests.size && ids.size == digests.size
    }

    /** Whether a fresh clustering has been computed that is not yet saved to a snapshot. */
    fun clustersNeedPersist(): Boolean = !clustersPersisted && clusterCache.isNotEmpty()

    /** The theme clusters placed on the knowledge map as a static layout (biggest themes centred). */
    fun map(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): List<MapNode> = MapLayout.layout(clusters(edgeThreshold))

    /**
     * The themes as the UI sees them, in the canonical order the tabs, map and
     * graph share: the user's pinned themes first, then biggest first. Themes the
     * user merged are folded into one, keyed by the group's representative
     * signature. Each view carries a stable signature (for rename/pin/merge) and
     * the user's custom name when set. The tab strip shows every theme (scrolling
     * as the index for a large collection); the map and graph cap the visual at
     * [MapLayout.MAX_NODES].
     */
    fun themeViews(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): List<ThemeView> {
        // Automatic themes, left exactly as clustered. Custom themes are additive, so
        // a digest keeps its automatic home and also shows in any custom theme it is
        // in; no automatic cluster empties as a side effect.
        val grouped = LinkedHashMap<String, MutableList<Cluster>>()
        clusters(edgeThreshold).forEach { cluster ->
            grouped.getOrPut(themeChoices.rootOf(cluster.signature())) { mutableListOf() }.add(cluster)
        }
        val autoViews =
            grouped.map { (identity, parts) ->
                val theme = if (parts.size == 1) parts.first() else combineThemes(parts)
                val named = themeChoices.nameOf(identity)
                val labelled = if (named != null) theme.copy(label = named) else theme
                ThemeView(
                    labelled,
                    identity,
                    themeChoices.isPinned(identity),
                    merged = parts.size > 1,
                    custom = false,
                    query = "",
                    excludedIds = emptyList(),
                )
            }
        // The user's own themes, each appended as its own theme.
        val byId = digests.associateBy { it.id }
        val customViews = customThemes.all().map { customThemeView(it, byId) }
        // Custom themes first (the user made them on purpose), then pinned automatic
        // themes, then by size.
        return (customViews + autoViews)
            .sortedWith(
                compareByDescending<ThemeView> { it.custom }
                    .thenByDescending { it.pinned }
                    .thenByDescending { it.cluster.members.size },
            )
    }

    private fun customThemeView(
        theme: CustomTheme,
        byId: Map<String, Digest>,
    ): ThemeView {
        // A manual theme resolves its member ids against the current digests, so one
        // that no longer matches (deleted, or ambiguous and re-suffixed) is left out
        // rather than misattributed. A saved-search theme matches live against the
        // index, minus the ids the user excluded as false positives.
        val members =
            when (theme.kind) {
                CustomThemeKind.MANUAL -> theme.memberIds.mapNotNull { byId[it] }
                CustomThemeKind.SEARCH -> searchMembers(theme.query, theme.excludedIds.toHashSet())
            }
        return ThemeView(
            cluster =
                Cluster(
                    label = theme.name,
                    keywords = emptyList(),
                    summary = members.firstOrNull()?.text.orEmpty(),
                    members = members,
                ),
            signature = theme.id,
            pinned = false,
            merged = false,
            custom = true,
            query = if (theme.kind == CustomThemeKind.SEARCH) theme.query else "",
            excludedIds = theme.excludedIds,
        )
    }

    private fun searchMembers(
        query: String,
        excluded: Set<String>,
    ): List<Digest> {
        if (query.isBlank() || digests.isEmpty()) return emptyList()
        return search(query, digests.size).mapNotNull { if (it.digest.id in excluded) null else it.digest }
    }

    /** Create a manual custom theme named [name]; returns its new stable id. */
    fun createCustomTheme(name: String): String = customThemes.createManual(name)

    /**
     * Create a manual custom theme named [name] with [digestId] already in it, as one
     * mutation, so the bridge persists it with a single write and rolls both the
     * theme and its first member back together if that write fails. Returns the id.
     */
    fun createCustomThemeWith(
        name: String,
        digestId: String,
    ): String {
        val id = customThemes.createManual(name)
        customThemes.add(id, digestId)
        return id
    }

    /**
     * Create a manual custom theme named [name] with every digest in [digestIds] already
     * in it, as one mutation, so the bridge persists it with a single write and rolls the
     * theme and all its members back together if that write fails. Returns the id.
     */
    fun createCustomThemeWithMany(
        name: String,
        digestIds: List<String>,
    ): String {
        val id = customThemes.createManual(name)
        digestIds.forEach { customThemes.add(id, it) }
        return id
    }

    /** Create a saved-search theme named [name] for [query]; returns its new stable id. */
    fun createSearchTheme(
        name: String,
        query: String,
    ): String = customThemes.createSearch(name, query)

    /** Rename the custom theme [id] (blank name allowed; the UI prevents it). */
    fun renameCustomTheme(
        id: String,
        name: String,
    ) = customThemes.rename(id, name)

    /** Delete the custom theme [id]. */
    fun deleteCustomTheme(id: String) = customThemes.delete(id)

    /** Add digest [digestId] to the manual theme [id] (ignored for a saved-search theme). */
    fun addToCustomTheme(
        id: String,
        digestId: String,
    ) = customThemes.add(id, digestId)

    /** Add every digest in [digestIds] to the manual theme [id] (ignored for a saved-search theme). */
    fun addManyToCustomTheme(
        id: String,
        digestIds: List<String>,
    ) {
        digestIds.forEach { customThemes.add(id, it) }
    }

    /** Remove digest [digestId] from theme [id]: a manual member, or a saved-search exclusion. */
    fun removeFromCustomTheme(
        id: String,
        digestId: String,
    ) = customThemes.remove(id, digestId)

    private fun combineThemes(parts: List<Cluster>): Cluster =
        Cluster(
            label = parts.joinToString(" + ") { it.label },
            keywords = parts.flatMap { it.keywords }.distinct(),
            summary = parts.first().summary,
            members = parts.flatMap { it.members }.distinctBy { it.id },
        )

    /** The themes' clusters in the canonical order, labels already the user's custom names. */
    fun themesBySize(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): List<Cluster> =
        themeViews(edgeThreshold).map { it.cluster }

    /**
     * The knowledge graph: the themes (biggest first, capped at the map's node
     * limit) and the cross-theme connections between them, for the "Collection at
     * the centre" graph mode. Reuses the same ordering the tabs show so the two
     * agree on each theme's index.
     */
    fun themeGraph(edgeThreshold: Double = DigestClusterer.DEFAULT_EDGE_THRESHOLD): ThemeGraph =
        ThemeGraphBuilder(themesBySize(edgeThreshold).take(MapLayout.MAX_NODES), similarity, links).build()

    /**
     * A handful of digests to rediscover, for retention: an even spread across the
     * collection sorted oldest-first, so the user re-encounters old notes rather
     * than only the newest. Deterministic for a given collection. Fewer than
     * [count] digests are all returned, oldest first.
     */
    fun rediscover(count: Int = DEFAULT_REDISCOVER): List<Digest> {
        if (digests.isEmpty() || count <= 0) return emptyList()
        val byAge = digests.sortedBy { it.createdAt }
        return if (byAge.size <= count) {
            byAge
        } else {
            val step = byAge.size.toDouble() / count
            (0 until count).map { byAge[(it * step).toInt()] }
        }
    }

    /**
     * The digests for the user to keep: readable Markdown grouped by source
     * document when [asMarkdown], otherwise JSON in the normalized model.
     */
    fun export(asMarkdown: Boolean): String = if (asMarkdown) DigestExporter.toMarkdown(digests) else DigestExporter.toJson(digests)

    /**
     * A research document: the discovered themes with their passages, followed by
     * the confirmed connections between passages and how the user typed them. The
     * knowledge structure to carry into a mind map or paper.
     */
    fun exportResearch(): String = DigestExporter.toResearch(themeViews(), researchConnections())

    /** Cloze-deletion flashcards from the digests, for active recall, up to [count]. */
    fun flashcards(count: Int = DEFAULT_FLASHCARDS): List<Flashcard> = Flashcards.from(digests, count)

    private fun researchConnections(): List<ResearchConnection> {
        val byId = digests.associateBy { it.id }
        val seen = HashSet<String>()
        val out = mutableListOf<ResearchConnection>()
        digests.forEach { from ->
            links.approvedPartnersOf(from.id).forEach { partnerId ->
                val key = if (from.id <= partnerId) "${from.id}\u0000$partnerId" else "$partnerId\u0000${from.id}"
                val other = byId[partnerId]
                if (other != null && seen.add(key)) {
                    val relation = links.typeOf(from.id, partnerId) ?: "Related to"
                    out.add(ResearchConnection(from.text, relation, other.text))
                }
            }
        }
        return out
    }

    companion object {
        /** Bumped when the on-device index layout changes. */
        const val SCHEMA_VERSION = 1

        // Bumped when a change to tokenizing, weighting or clustering alters the
        // themes a given corpus produces, so a snapshot from an older build is
        // rejected and the themes are rebuilt rather than shown stale.
        // 2: filler words of languages other than English no longer form or name themes.
        const val ALGORITHM_VERSION = 2

        /** How many digests to resurface for rediscovery by default. */
        const val DEFAULT_REDISCOVER = 5

        /** How many flashcards to build by default. */
        const val DEFAULT_FLASHCARDS = 20
    }
}
