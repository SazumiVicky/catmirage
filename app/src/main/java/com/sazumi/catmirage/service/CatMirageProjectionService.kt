package com.sazumi.catmirage.service

import android.app.Activity
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.view.WindowManager
import android.widget.Toast
import androidx.core.app.NotificationCompat
import com.sazumi.catmirage.CatMirageApplication
import com.sazumi.catmirage.R
import com.sazumi.catmirage.engine.DualInspectorFusionEngine
import com.sazumi.catmirage.engine.ForegroundAppResolver
import com.sazumi.catmirage.engine.TargetAppFontInspector
import com.sazumi.catmirage.engine.VisualAppFingerprintEngine
import com.sazumi.catmirage.model.MirageFrameSession
import com.sazumi.catmirage.state.MirageSessionStore
import com.sazumi.catmirage.ui.MainActivity
import com.sazumi.catmirage.ui.MirageCanvasActivity
import com.sazumi.catmirage.ui.ProjectionConsentActivity
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.cancel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.ByteArrayOutputStream
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference

class CatMirageProjectionService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var readerThread: HandlerThread? = null
    private var readerHandler: Handler? = null
    private var reticleController: FloatingReticleController? = null

    private val captureInProgress = AtomicBoolean(false)
    private val pendingFrameDeferred = AtomicReference<CompletableDeferred<Bitmap?>?>(null)
    private val cachedLatestFrame = AtomicReference<Bitmap?>(null)
    private val lastFrameSavedMs = AtomicLong(0L)
    private val suppressCacheUntilMs = AtomicLong(0L)

    private var screenWidth = 1080
    private var screenHeight = 2400
    private var screenDensityDpi = 420
    private var screenDensity = 2.625f

    override fun onCreate() {
        super.onCreate()
        refreshDisplayGeometry()
        reticleController = FloatingReticleController(
            context = this,
            onFreezeTap = { triggerFreezePipeline() },
            onHubLongPress = { openHubActivity() },
            onExitMirageLock = { exitMirageLockToCanvas() }
        )
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START_STANDBY -> {
                promoteForeground(withProjection = mediaProjection != null)
                val shown = reticleController?.showReticle() == true
                MirageSessionStore.setRuntimeFlags(
                    armed = true,
                    projection = mediaProjection != null,
                    pillVisible = shown
                )
            }
            ACTION_START_PROJECTION -> {
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
                val resultData = extractParcelableIntent(intent, EXTRA_RESULT_DATA)
                val freezeImmediately = intent.getBooleanExtra(EXTRA_FREEZE_AFTER_ARM, false)
                val showPill = intent.getBooleanExtra(EXTRA_SHOW_PILL, true)
                if (resultCode == Activity.RESULT_OK && resultData != null) {
                    promoteForeground(withProjection = true)
                    setupMediaProjection(resultCode, resultData)
                    MirageSessionStore.setPillPreferred(showPill)
                    val shown = if (showPill) {
                        reticleController?.showReticle() == true
                    } else {
                        reticleController?.hideReticle()
                        false
                    }
                    MirageSessionStore.setRuntimeFlags(
                        armed = true,
                        projection = mediaProjection != null,
                        pillVisible = shown
                    )
                    if (freezeImmediately) {
                        serviceScope.launch {
                            delay(550L)
                            triggerFreezePipeline()
                        }
                    }
                } else {
                    promoteForeground(withProjection = false)
                }
            }
            ACTION_FREEZE_NOW -> {
                promoteForeground(withProjection = mediaProjection != null)
                triggerFreezePipeline()
            }
            ACTION_FREEZE_DELAYED -> {
                promoteForeground(withProjection = mediaProjection != null)
                serviceScope.launch {
                    delay(480L)
                    triggerFreezePipeline()
                }
            }
            ACTION_CLEAR_FRAME_CACHE -> {
                suppressCacheUntilMs.set(System.currentTimeMillis() + 900L)
                val old = cachedLatestFrame.getAndSet(null)
                if (old != null && !old.isRecycled) {
                    old.recycle()
                }
                lastFrameSavedMs.set(0L)
            }
            ACTION_SET_RETICLE_VISIBLE -> {
                val visible = intent.getBooleanExtra(EXTRA_RETICLE_VISIBLE, true)
                MirageSessionStore.setPillPreferred(visible)
                if (visible) {
                    val shown = reticleController?.showReticle() == true
                    MirageSessionStore.setRuntimeFlags(pillVisible = shown)
                } else {
                    reticleController?.hideReticle()
                    MirageSessionStore.setRuntimeFlags(pillVisible = false)
                }
            }
            ACTION_SHOW_LOCK_OVERLAY -> {
                promoteForeground(withProjection = mediaProjection != null)
                val bitmap = MirageSessionStore.currentMirageLockBitmap()
                if (bitmap != null) {
                    val shown = reticleController?.showMirageLockOverlay(bitmap) == true
                    MirageSessionStore.setRuntimeFlags(locked = shown, pillVisible = false)
                }
            }
            ACTION_HIDE_LOCK_OVERLAY -> {
                reticleController?.hideMirageLockOverlay()
                val shown = if (MirageSessionStore.isServiceArmed() && MirageSessionStore.isPillPreferred()) {
                    reticleController?.showReticle() == true
                } else {
                    false
                }
                MirageSessionStore.setMirageLockBitmap(null)
                MirageSessionStore.setRuntimeFlags(locked = false, pillVisible = shown)
            }
            ACTION_STOP -> {
                stopAllAndShutdown()
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        releaseProjectionResources()
        reticleController?.hideMirageLockOverlay()
        reticleController?.hideReticle()
        MirageSessionStore.setRuntimeFlags(
            armed = false,
            projection = false,
            pillVisible = false,
            locked = false
        )
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun promoteForeground(withProjection: Boolean) {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val type = if (withProjection) {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION or
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            } else {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            }
            startForeground(SAZUMI_NOTIF_ID, notification, type)
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val type = if (withProjection) {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            } else {
                0
            }
            startForeground(SAZUMI_NOTIF_ID, notification, type)
        } else {
            startForeground(SAZUMI_NOTIF_ID, notification)
        }
    }

    private fun setupMediaProjection(resultCode: Int, data: Intent) {
        releaseProjectionResources()
        refreshDisplayGeometry()

        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val projection = manager.getMediaProjection(resultCode, data) ?: return
        mediaProjection = projection

        val thread = HandlerThread("sazumi_projection_reader").apply { start() }
        val handler = Handler(thread.looper)
        readerThread = thread
        readerHandler = handler

        projection.registerCallback(
            object : MediaProjection.Callback() {
                override fun onStop() {
                    Handler(Looper.getMainLooper()).post {
                        releaseProjectionResources()
                        MirageSessionStore.setRuntimeFlags(projection = false)
                    }
                }
            },
            handler
        )

        val reader = ImageReader.newInstance(
            screenWidth,
            screenHeight,
            PixelFormat.RGBA_8888,
            2
        )
        reader.setOnImageAvailableListener({ ir ->
            val image = try {
                ir.acquireLatestImage()
            } catch (_: Exception) {
                null
            } ?: return@setOnImageAvailableListener

            try {
                val now = System.currentTimeMillis()
                val pending = pendingFrameDeferred.get()
                val shouldRefreshCache =
                    now >= suppressCacheUntilMs.get() &&
                        (cachedLatestFrame.get() == null || now - lastFrameSavedMs.get() >= 220L)

                if (pending != null || shouldRefreshCache) {
                    val bmp = convertImageToBitmap(image, screenWidth, screenHeight)
                    if (bmp != null && !isBlankBitmap(bmp)) {
                        if (pending != null && pendingFrameDeferred.compareAndSet(pending, null)) {
                            val safeCopy = bmp.copy(Bitmap.Config.ARGB_8888, false)
                            pending.complete(safeCopy)
                        }
                        if (now >= suppressCacheUntilMs.get()) {
                            val old = cachedLatestFrame.getAndSet(bmp)
                            lastFrameSavedMs.set(now)
                            if (old != null && old !== bmp && !old.isRecycled) {
                                old.recycle()
                            }
                        } else if (!bmp.isRecycled) {
                            bmp.recycle()
                        }
                    } else if (bmp != null && !bmp.isRecycled) {
                        bmp.recycle()
                    }
                }
            } finally {
                image.close()
            }
        }, handler)

        imageReader = reader
        virtualDisplay = projection.createVirtualDisplay(
            "sazumi_catmirage_display",
            screenWidth,
            screenHeight,
            screenDensityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            reader.surface,
            object : VirtualDisplay.Callback() {
                override fun onPaused() {}
                override fun onResumed() {}
                override fun onStopped() {}
            },
            handler
        )
    }

    private fun triggerFreezePipeline() {
        if (!captureInProgress.compareAndSet(false, true)) return

        serviceScope.launch {
            try {
                refreshDisplayGeometry()
                reticleController?.hideMirageLockOverlay()
                reticleController?.setReticleVisibility(false)
                delay(65L)

                val a11yService = CatMirageAccessibilityService.instance
                val (a11yPkg, rawA11yNodes) = a11yService?.snapshotVisibleNodes(
                    screenWidth,
                    screenHeight
                ) ?: ("" to emptyList())

                val pinnedPkg = MirageSessionStore.pinnedTargetPackage()
                val initialPkg = if (pinnedPkg.isNotBlank()) {
                    pinnedPkg
                } else {
                    ForegroundAppResolver.resolveForegroundPackage(
                        this@CatMirageProjectionService,
                        a11yPkg
                    )
                }

                val (capturedBitmap, method) = acquireScreenBitmap(a11yService)

                if (capturedBitmap == null) {
                    if (MirageSessionStore.isPillPreferred()) {
                        reticleController?.setReticleVisibility(true)
                    }
                    if (mediaProjection != null) {
                        Toast.makeText(
                            this@CatMirageProjectionService,
                            "Protected screen (FLAG_SECURE). Share a screenshot to CAT. or use Import Shot.",
                            Toast.LENGTH_LONG
                        ).show()
                    } else {
                        launchProjectionConsentForFreeze()
                    }
                    return@launch
                }

                suppressCacheUntilMs.set(System.currentTimeMillis() + 1400L)

                val sessionId = UUID.randomUUID().toString()
                val timestampMs = System.currentTimeMillis()

                val pngBytes = withContext(Dispatchers.Default) {
                    val out = ByteArrayOutputStream(capturedBitmap.byteCount / 6)
                    capturedBitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
                    out.toByteArray()
                }

                val initialNodes = DualInspectorFusionEngine.buildQuickA11yNodes(
                    capturedBitmap,
                    rawA11yNodes,
                    initialPkg
                )

                val initialSession = MirageFrameSession(
                    sessionId = sessionId,
                    timestampMs = timestampMs,
                    width = capturedBitmap.width,
                    height = capturedBitmap.height,
                    density = screenDensity,
                    targetPackage = initialPkg,
                    targetAppName = initialPkg.substringAfterLast('.'),
                    captureMethod = method,
                    pngBytes = pngBytes,
                    nodes = initialNodes,
                    extractedFonts = emptyList(),
                    inspectionReady = false
                )

                MirageSessionStore.updateSession(initialSession, capturedBitmap)
                launchMirageCanvasActivity()

                val knownPkg = initialPkg != "android.system" && initialPkg.isNotBlank()
                val (fusedNodes, fontResult) = if (knownPkg) {
                    coroutineScope {
                        val ocrJob = async(Dispatchers.Default) {
                            DualInspectorFusionEngine.inspect(
                                capturedBitmap,
                                rawA11yNodes,
                                initialPkg
                            )
                        }
                        val fontJob = async(Dispatchers.IO) {
                            TargetAppFontInspector.inspectAppAndSystemFonts(
                                this@CatMirageProjectionService,
                                initialPkg
                            )
                        }
                        ocrJob.await() to fontJob.await()
                    }
                } else {
                    val nodes = DualInspectorFusionEngine.inspect(
                        capturedBitmap,
                        rawA11yNodes,
                        initialPkg
                    )
                    val detectedPkg = VisualAppFingerprintEngine.identifyInstalledPackageFromOcr(
                        this@CatMirageProjectionService,
                        nodes
                    ) ?: "android.system"
                    val fonts = withContext(Dispatchers.IO) {
                        TargetAppFontInspector.inspectAppAndSystemFonts(
                            this@CatMirageProjectionService,
                            detectedPkg
                        )
                    }
                    nodes to fonts
                }

                MirageSessionStore.updateSessionInspection(
                    sessionId = sessionId,
                    nodes = fusedNodes,
                    targetPackage = fontResult.packageName,
                    targetAppName = fontResult.appName,
                    targetFramework = fontResult.framework,
                    extractedFonts = fontResult.fonts,
                    ready = true
                )
            } finally {
                captureInProgress.set(false)
            }
        }
    }

    private suspend fun acquireScreenBitmap(
        a11yService: CatMirageAccessibilityService?
    ): Pair<Bitmap?, String> {
        if (mediaProjection != null && imageReader != null) {
            val deferred = CompletableDeferred<Bitmap?>()
            pendingFrameDeferred.set(deferred)
            reticleController?.pulseCompositorNudge()
            val fresh = withTimeoutOrNull(650L) { deferred.await() }
            pendingFrameDeferred.compareAndSet(deferred, null)
            if (fresh != null && !isBlankBitmap(fresh)) {
                return fresh to "media_projection"
            }
            fresh?.recycle()
        }

        if (a11yService != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val a11yDeferred = CompletableDeferred<Bitmap?>()
            a11yService.captureScreenshotApi30 { bmp ->
                a11yDeferred.complete(bmp)
            }
            val shot = withTimeoutOrNull(1800L) { a11yDeferred.await() }
            if (shot != null && !isBlankBitmap(shot)) {
                return shot to "accessibility_api30"
            }
            shot?.recycle()
        }

        if (mediaProjection != null) {
            val cached = cachedLatestFrame.get()
            if (cached != null && !cached.isRecycled && !isBlankBitmap(cached)) {
                return cached.copy(Bitmap.Config.ARGB_8888, false) to "media_projection_cached"
            }
        }

        return null to "none"
    }

    private fun isBlankBitmap(bitmap: Bitmap): Boolean {
        val w = bitmap.width
        val h = bitmap.height
        if (w < 8 || h < 8) return true
        val stepX = (w / 6).coerceAtLeast(1)
        val stepY = (h / 8).coerceAtLeast(1)
        var nonBlack = 0
        var y = stepY
        while (y < h) {
            var x = stepX
            while (x < w) {
                val px = bitmap.getPixel(x, y)
                if (Color.alpha(px) > 10 && (Color.red(px) > 4 || Color.green(px) > 4 || Color.blue(px) > 4)) {
                    nonBlack++
                    if (nonBlack >= 3) return false
                }
                x += stepX
            }
            y += stepY
        }
        return true
    }

    private fun convertImageToBitmap(image: Image, targetW: Int, targetH: Int): Bitmap? {
        return try {
            val plane = image.planes[0]
            val buffer = plane.buffer
            val pixelStride = plane.pixelStride.coerceAtLeast(1)
            val rowStride = plane.rowStride
            val rowPadding = rowStride - pixelStride * targetW
            val paddedWidth = targetW + rowPadding / pixelStride
            val padded = Bitmap.createBitmap(paddedWidth, targetH, Bitmap.Config.ARGB_8888)
            padded.copyPixelsFromBuffer(buffer)
            if (paddedWidth == targetW) {
                padded
            } else {
                val cropped = Bitmap.createBitmap(padded, 0, 0, targetW, targetH)
                padded.recycle()
                cropped
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun launchMirageCanvasActivity() {
        val intent = Intent(this, MirageCanvasActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TASK or
                    Intent.FLAG_ACTIVITY_NO_ANIMATION
            )
        }
        startActivity(intent)
    }

    private fun launchProjectionConsentForFreeze() {
        val intent = Intent(this, ProjectionConsentActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TASK or
                    Intent.FLAG_ACTIVITY_NO_ANIMATION
            )
            putExtra(EXTRA_FREEZE_AFTER_ARM, true)
        }
        startActivity(intent)
    }

    private fun openHubActivity() {
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        startActivity(intent)
    }

    private fun exitMirageLockToCanvas() {
        reticleController?.hideMirageLockOverlay()
        MirageSessionStore.setMirageLockBitmap(null)
        MirageSessionStore.setRuntimeFlags(locked = false)
        launchMirageCanvasActivity()
    }

    private fun refreshDisplayGeometry() {
        val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val dm = resources.displayMetrics
        screenDensityDpi = dm.densityDpi
        screenDensity = dm.density
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bounds = wm.maximumWindowMetrics.bounds
            screenWidth = bounds.width().coerceAtLeast(1)
            screenHeight = bounds.height().coerceAtLeast(1)
        } else {
            val realMetrics = DisplayMetrics()
            @Suppress("DEPRECATION")
            wm.defaultDisplay.getRealMetrics(realMetrics)
            screenWidth = realMetrics.widthPixels.coerceAtLeast(1)
            screenHeight = realMetrics.heightPixels.coerceAtLeast(1)
            screenDensityDpi = realMetrics.densityDpi
            screenDensity = realMetrics.density
        }
    }

    private fun releaseProjectionResources() {
        try {
            virtualDisplay?.release()
        } catch (_: Exception) {
        }
        virtualDisplay = null

        try {
            imageReader?.close()
        } catch (_: Exception) {
        }
        imageReader = null

        try {
            mediaProjection?.stop()
        } catch (_: Exception) {
        }
        mediaProjection = null

        readerThread?.quitSafely()
        readerThread = null
        readerHandler = null

        val old = cachedLatestFrame.getAndSet(null)
        if (old != null && !old.isRecycled) {
            old.recycle()
        }
        lastFrameSavedMs.set(0L)
    }

    private fun stopAllAndShutdown() {
        releaseProjectionResources()
        reticleController?.hideMirageLockOverlay()
        reticleController?.hideReticle()
        MirageSessionStore.setMirageLockBitmap(null)
        MirageSessionStore.setRuntimeFlags(
            armed = false,
            projection = false,
            pillVisible = false,
            locked = false
        )
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun buildNotification(): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            10,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val freezeIntent = PendingIntent.getService(
            this,
            11,
            Intent(this, CatMirageProjectionService::class.java).setAction(ACTION_FREEZE_DELAYED),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val stopIntent = PendingIntent.getService(
            this,
            12,
            Intent(this, CatMirageProjectionService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, CatMirageApplication.SAZUMI_CHANNEL_ID)
            .setSmallIcon(R.drawable.sazumi_ic_notification)
            .setContentTitle(getString(R.string.sazumi_notif_title))
            .setContentText(getString(R.string.sazumi_notif_text))
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(openIntent)
            .addAction(0, getString(R.string.sazumi_notif_action_freeze), freezeIntent)
            .addAction(0, getString(R.string.sazumi_notif_action_stop), stopIntent)
            .build()
    }

    private fun extractParcelableIntent(intent: Intent, key: String): Intent? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(key, Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(key)
        }
    }

    companion object {
        const val SAZUMI_NOTIF_ID = 7071
        const val ACTION_START_STANDBY = "com.sazumi.catmirage.ACTION_START_STANDBY"
        const val ACTION_START_PROJECTION = "com.sazumi.catmirage.ACTION_START_PROJECTION"
        const val ACTION_FREEZE_NOW = "com.sazumi.catmirage.ACTION_FREEZE_NOW"
        const val ACTION_FREEZE_DELAYED = "com.sazumi.catmirage.ACTION_FREEZE_DELAYED"
        const val ACTION_CLEAR_FRAME_CACHE = "com.sazumi.catmirage.ACTION_CLEAR_FRAME_CACHE"
        const val ACTION_SET_RETICLE_VISIBLE = "com.sazumi.catmirage.ACTION_SET_RETICLE_VISIBLE"
        const val ACTION_SHOW_LOCK_OVERLAY = "com.sazumi.catmirage.ACTION_SHOW_LOCK_OVERLAY"
        const val ACTION_HIDE_LOCK_OVERLAY = "com.sazumi.catmirage.ACTION_HIDE_LOCK_OVERLAY"
        const val ACTION_STOP = "com.sazumi.catmirage.ACTION_STOP"

        const val EXTRA_RESULT_CODE = "sazumi_result_code"
        const val EXTRA_RESULT_DATA = "sazumi_result_data"
        const val EXTRA_FREEZE_AFTER_ARM = "sazumi_freeze_after_arm"
        const val EXTRA_SHOW_PILL = "sazumi_show_pill"
        const val EXTRA_COLLAPSE_AND_FREEZE = "sazumi_collapse_and_freeze"
        const val EXTRA_RETICLE_VISIBLE = "sazumi_reticle_visible"
    }
}
