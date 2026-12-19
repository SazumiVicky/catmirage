package com.sazumi.catmirage.state

import android.graphics.Bitmap
import com.sazumi.catmirage.model.MirageFrameSession
import com.sazumi.catmirage.model.MirageNode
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
    private val serviceArmedRef = AtomicBoolean(false)
    private val projectionActiveRef = AtomicBoolean(false)
    private val floatingPillVisibleRef = AtomicBoolean(false)
    private val mirageLockedRef = AtomicBoolean(false)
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

    fun isServiceArmed(): Boolean = serviceArmedRef.get()

    fun isProjectionActive(): Boolean = projectionActiveRef.get()

    fun isFloatingPillVisible(): Boolean = floatingPillVisibleRef.get()

    fun isMirageLocked(): Boolean = mirageLockedRef.get()

    fun captureCount(): Int = captureCounter.get()

    fun updateSession(session: MirageFrameSession, bitmap: Bitmap) {
        rawBitmapRef.set(bitmap)
        sessionRef.set(session)
        captureCounter.incrementAndGet()
        notifySession(session)
        notifyRuntime()
    }

    fun updateSessionNodes(sessionId: String, nodes: List<MirageNode>, ready: Boolean) {
        val current = sessionRef.get() ?: return
        if (current.sessionId != sessionId) return
        val updated = current.copy(nodes = nodes, inspectionReady = ready)
        sessionRef.set(updated)
        notifySession(updated)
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
        notifySession(null)
        notifyRuntime()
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
