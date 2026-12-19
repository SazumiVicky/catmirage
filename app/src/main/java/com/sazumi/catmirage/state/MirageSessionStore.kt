package com.sazumi.catmirage.state

import android.graphics.Bitmap
import com.sazumi.catmirage.model.ExtractedFontAsset
import com.sazumi.catmirage.model.MirageFrameSession
import com.sazumi.catmirage.model.MirageNode
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference

object MirageSessionStore {

    interface Listener {
        fun onSazumiSessionUpdated(session: MirageFrameSession?)
        fun onSazumiRuntimeChanged()
    }

    private val sessionRef = AtomicReference<MirageFrameSession?>(null)
    private val rawBitmapRef = AtomicReference<Bitmap?>(null)
    private val mirageLockBitmapRef = AtomicReference<Bitmap?>(null)
    private val fontBytesMap = ConcurrentHashMap<String, ExtractedFontAsset>()
    private val serviceArmedRef = AtomicBoolean(false)
    private val projectionActiveRef = AtomicBoolean(false)
    private val floatingPillVisibleRef = AtomicBoolean(false)
    private val pillPreferredRef = AtomicBoolean(true)
    private val mirageLockedRef = AtomicBoolean(false)
    private val pinnedAppPkgRef = AtomicReference<String>("")
    private val pinnedAppNameRef = AtomicReference<String>("Auto Detect")
    private val captureCounter = AtomicInteger(0)
    private val listeners = CopyOnWriteArraySet<Listener>()

    fun addListener(listener: Listener) {
        listeners.add(listener)
    }

    fun removeListener(listener: Listener) {
        listeners.remove(listener)
    }

    fun currentSession(): MirageFrameSession? = sessionRef.get()

    fun currentBitmap(): Bitmap? = rawBitmapRef.get()

    fun currentMirageLockBitmap(): Bitmap? = mirageLockBitmapRef.get()

    fun getExtractedFont(id: String): ExtractedFontAsset? = fontBytesMap[id]

    fun cachePreviewFonts(fonts: List<ExtractedFontAsset>) {
        for (font in fonts) {
            fontBytesMap[font.id] = font
        }
    }

    fun isServiceArmed(): Boolean = serviceArmedRef.get()

    fun isProjectionActive(): Boolean = projectionActiveRef.get()

    fun isFloatingPillVisible(): Boolean = floatingPillVisibleRef.get()

    fun isPillPreferred(): Boolean = pillPreferredRef.get()

    fun setPillPreferred(preferred: Boolean) {
        pillPreferredRef.set(preferred)
        notifyRuntime()
    }

    fun isMirageLocked(): Boolean = mirageLockedRef.get()

    fun pinnedTargetPackage(): String = pinnedAppPkgRef.get()

    fun pinnedTargetAppName(): String = pinnedAppNameRef.get()

    fun setPinnedTargetApp(pkg: String, appName: String) {
        pinnedAppPkgRef.set(pkg)
        pinnedAppNameRef.set(appName.ifBlank { "Auto Detect" })
        notifyRuntime()
    }

    fun captureCount(): Int = captureCounter.get()

    fun updateSession(session: MirageFrameSession, bitmap: Bitmap) {
        storeFontAssets(session.extractedFonts)
        rawBitmapRef.set(bitmap)
        sessionRef.set(session)
        captureCounter.incrementAndGet()
        notifySession(session)
        notifyRuntime()
    }

    fun updateSessionInspection(
        sessionId: String,
        nodes: List<MirageNode>,
        targetPackage: String,
        targetAppName: String,
        targetFramework: String,
        extractedFonts: List<ExtractedFontAsset>,
        ready: Boolean
    ) {
        val current = sessionRef.get() ?: return
        if (current.sessionId != sessionId) return
        storeFontAssets(extractedFonts)
        val updated = current.copy(
            nodes = nodes,
            targetPackage = targetPackage,
            targetAppName = targetAppName,
            targetFramework = targetFramework,
            extractedFonts = extractedFonts,
            inspectionReady = ready
        )
        sessionRef.set(updated)
        notifySession(updated)
    }

    fun updateSessionFonts(
        targetPackage: String,
        targetAppName: String,
        targetFramework: String,
        extractedFonts: List<ExtractedFontAsset>
    ): MirageFrameSession? {
        val current = sessionRef.get() ?: return null
        storeFontAssets(extractedFonts)
        val updated = current.copy(
            targetPackage = targetPackage,
            targetAppName = targetAppName,
            targetFramework = targetFramework,
            extractedFonts = extractedFonts,
            timestampMs = System.currentTimeMillis()
        )
        sessionRef.set(updated)
        notifySession(updated)
        return updated
    }

    fun setMirageLockBitmap(bitmap: Bitmap?) {
        mirageLockBitmapRef.set(bitmap)
        mirageLockedRef.set(bitmap != null)
        notifyRuntime()
    }

    fun setRuntimeFlags(
        armed: Boolean = serviceArmedRef.get(),
        projection: Boolean = projectionActiveRef.get(),
        pillVisible: Boolean = floatingPillVisibleRef.get(),
        locked: Boolean = mirageLockedRef.get()
    ) {
        serviceArmedRef.set(armed)
        projectionActiveRef.set(projection)
        floatingPillVisibleRef.set(pillVisible)
        mirageLockedRef.set(locked)
        notifyRuntime()
    }

    fun clearSession() {
        sessionRef.set(null)
        rawBitmapRef.set(null)
        fontBytesMap.clear()
        notifySession(null)
        notifyRuntime()
    }

    private fun storeFontAssets(fonts: List<ExtractedFontAsset>) {
        fontBytesMap.clear()
        for (font in fonts) {
            fontBytesMap[font.id] = font
        }
    }

    private fun notifySession(session: MirageFrameSession?) {
        for (listener in listeners) {
            listener.onSazumiSessionUpdated(session)
        }
    }

    private fun notifyRuntime() {
        for (listener in listeners) {
            listener.onSazumiRuntimeChanged()
        }
    }
}
