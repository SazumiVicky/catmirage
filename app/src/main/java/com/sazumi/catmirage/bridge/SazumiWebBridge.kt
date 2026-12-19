package com.sazumi.catmirage.bridge

import android.Manifest
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.view.HapticFeedbackConstants
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.sazumi.catmirage.BuildConfig
import com.sazumi.catmirage.engine.DualInspectorFusionEngine
import com.sazumi.catmirage.engine.PixelStyleSampler
import com.sazumi.catmirage.engine.TargetAppFontInspector
import com.sazumi.catmirage.model.MirageFrameSession
import com.sazumi.catmirage.service.CatMirageAccessibilityService
import com.sazumi.catmirage.service.CatMirageProjectionService
import com.sazumi.catmirage.state.MirageSessionStore
import com.sazumi.catmirage.ui.EdgeToEdgeHelper
import com.sazumi.catmirage.ui.MirageCanvasActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

class SazumiWebBridge(
    private val activity: Activity,
    private val webView: WebView,
    private val scope: CoroutineScope,
    private val mode: String,
    private val onRequestProjection: (Boolean, Boolean) -> Unit,
    private val onRequestNotifications: () -> Unit,
    private val onRequestImportImage: () -> Unit,
    private val onCloseCanvas: () -> Unit
) {

    private var pendingExportMode: String = "gallery"
    private val exportBuffer = StringBuilder(262144)

    @JavascriptInterface
    fun sazumi_get_status(): String {
        val overlayGranted = Settings.canDrawOverlays(activity)
        val a11yGranted = CatMirageAccessibilityService.isConnected()
        val notifGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }

        val session = MirageSessionStore.currentSession()
        return JSONObject().apply {
            put("sazumi_mode", mode)
            put("sazumi_overlay_granted", overlayGranted)
            put("sazumi_a11y_granted", a11yGranted)
            put("sazumi_pinned_pkg", MirageSessionStore.pinnedTargetPackage())
            put("sazumi_pinned_app_name", MirageSessionStore.pinnedTargetAppName())
            put("sazumi_notif_granted", notifGranted)
            put("sazumi_service_armed", MirageSessionStore.isServiceArmed())
            put("sazumi_projection_active", MirageSessionStore.isProjectionActive())
            put("sazumi_pill_visible", MirageSessionStore.isFloatingPillVisible())
            put("sazumi_pill_preferred", MirageSessionStore.isPillPreferred())
            put("sazumi_mirage_locked", MirageSessionStore.isMirageLocked())
            put("sazumi_has_session", session != null)
            put("sazumi_capture_count", MirageSessionStore.captureCount())
            put("sazumi_api_level", Build.VERSION.SDK_INT)
            put("sazumi_supports_a11y_shot", Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
            put("sazumi_version", BuildConfig.VERSION_NAME)
        }.toString()
    }

    @JavascriptInterface
    fun sazumi_get_session(): String {
        val session = MirageSessionStore.currentSession() ?: return "{}"
        return session.toMetaJson().toString()
    }

    @JavascriptInterface
    fun sazumi_request_overlay() {
        activity.runOnUiThread {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${activity.packageName}")
            )
            activity.startActivity(intent)
        }
    }

    @JavascriptInterface
    fun sazumi_request_accessibility() {
        activity.runOnUiThread {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
            activity.startActivity(intent)
        }
    }

    @JavascriptInterface
    fun sazumi_open_app_info() {
        activity.runOnUiThread {
            val intent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${activity.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(intent)
        }
    }

    @JavascriptInterface
    fun sazumi_open_url(url: String) {
        activity.runOnUiThread {
            try {
                val safeUrl = if (url.startsWith("https://") || url.startsWith("http://")) url else "https://sazu.me"
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                activity.startActivity(intent)
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun sazumi_set_pinned_app(pkg: String, appName: String) {
        MirageSessionStore.setPinnedTargetApp(pkg, appName)
    }

    @JavascriptInterface
    fun sazumi_import_image() {
        activity.runOnUiThread {
            onRequestImportImage()
        }
    }

    @JavascriptInterface
    fun sazumi_request_notifications() {
        activity.runOnUiThread {
            onRequestNotifications()
        }
    }

    @JavascriptInterface
    fun sazumi_arm_engine(useProjection: Boolean) {
        activity.runOnUiThread {
            if (useProjection) {
                onRequestProjection(false, true)
            } else {
                val intent = Intent(activity, CatMirageProjectionService::class.java).apply {
                    action = CatMirageProjectionService.ACTION_START_STANDBY
                }
                ContextCompat.startForegroundService(activity, intent)
            }
        }
    }

    @JavascriptInterface
    fun sazumi_arm_zero_overlay() {
        activity.runOnUiThread {
            onRequestProjection(false, false)
        }
    }

    @JavascriptInterface
    fun sazumi_disarm_engine() {
        activity.runOnUiThread {
            val intent = Intent(activity, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_STOP
            }
            activity.startService(intent)
        }
    }

    @JavascriptInterface
    fun sazumi_trigger_freeze() {
        activity.runOnUiThread {
            if (!MirageSessionStore.isProjectionActive() &&
                !(CatMirageAccessibilityService.isConnected() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
            ) {
                onRequestProjection(true, MirageSessionStore.isPillPreferred())
                return@runOnUiThread
            }
            if (mode == "hub") {
                activity.moveTaskToBack(true)
                scope.launch {
                    delay(520L)
                    val intent = Intent(activity, CatMirageProjectionService::class.java).apply {
                        action = CatMirageProjectionService.ACTION_FREEZE_NOW
                    }
                    ContextCompat.startForegroundService(activity, intent)
                }
                return@runOnUiThread
            }
            val intent = Intent(activity, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_FREEZE_NOW
            }
            ContextCompat.startForegroundService(activity, intent)
        }
    }

    @JavascriptInterface
    fun sazumi_toggle_reticle(visible: Boolean) {
        activity.runOnUiThread {
            val intent = Intent(activity, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_SET_RETICLE_VISIBLE
                putExtra(CatMirageProjectionService.EXTRA_RETICLE_VISIBLE, visible)
            }
            activity.startService(intent)
        }
    }

    @JavascriptInterface
    fun sazumi_open_canvas() {
        activity.runOnUiThread {
            if (MirageSessionStore.currentSession() != null) {
                val intent = Intent(activity, MirageCanvasActivity::class.java).apply {
                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_SINGLE_TOP or
                            Intent.FLAG_ACTIVITY_NO_ANIMATION
                    )
                }
                activity.startActivity(intent)
            }
        }
    }

    @JavascriptInterface
    fun sazumi_close_canvas() {
        activity.runOnUiThread {
            onCloseCanvas()
        }
    }

    @JavascriptInterface
    fun sazumi_set_immersive(immersive: Boolean) {
        activity.runOnUiThread {
            EdgeToEdgeHelper.applyObsidianEdgeToEdge(activity, hideSystemBars = immersive)
        }
    }

    @JavascriptInterface
    fun sazumi_haptic(kind: String) {
        activity.runOnUiThread {
            val code = when (kind) {
                "confirm" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    HapticFeedbackConstants.CONFIRM
                } else {
                    HapticFeedbackConstants.VIRTUAL_KEY
                }
                "long" -> HapticFeedbackConstants.LONG_PRESS
                else -> HapticFeedbackConstants.CLOCK_TICK
            }
            webView.performHapticFeedback(code)
        }
    }

    @JavascriptInterface
    fun sazumi_sample_pixel(x: Int, y: Int): String {
        val bitmap = MirageSessionStore.currentBitmap() ?: return "#FFFFFF"
        return PixelStyleSampler.samplePointHex(bitmap, x, y)
    }

    @JavascriptInterface
    fun sazumi_inspect_region(left: Int, top: Int, right: Int, bottom: Int) {
        val bitmap = MirageSessionStore.currentBitmap() ?: return
        val pkg = MirageSessionStore.currentSession()?.targetPackage ?: "manual.region"
        scope.launch {
            val node = DualInspectorFusionEngine.inspectRegion(bitmap, left, top, right, bottom, pkg)
            val payload = JSONObject.quote(node.toJson().toString())
            withContext(Dispatchers.Main) {
                webView.evaluateJavascript("window.sazumi_on_region_node && window.sazumi_on_region_node($payload);", null)
            }
        }
    }

    @JavascriptInterface
    fun sazumi_inspect_point(tapX: Int, tapY: Int) {
        val bitmap = MirageSessionStore.currentBitmap() ?: return
        val pkg = MirageSessionStore.currentSession()?.targetPackage ?: "manual.point"
        scope.launch {
            val node = DualInspectorFusionEngine.inspectAtPoint(bitmap, tapX, tapY, pkg) ?: return@launch
            val payload = JSONObject.quote(node.toJson().toString())
            withContext(Dispatchers.Main) {
                webView.evaluateJavascript("window.sazumi_on_region_node && window.sazumi_on_region_node($payload);", null)
            }
        }
    }

    @JavascriptInterface
    fun sazumi_list_apps(): String {
        return TargetAppFontInspector.listLaunchableAppsJson(activity)
    }

    @JavascriptInterface
    fun sazumi_load_app_fonts(targetPackage: String) {
        scope.launch(Dispatchers.IO) {
            val result = TargetAppFontInspector.inspectAppAndSystemFonts(activity, targetPackage)
            MirageSessionStore.updateSessionFonts(
                targetPackage = result.packageName,
                targetAppName = result.appName,
                targetFramework = result.framework,
                extractedFonts = result.fonts
            )
        }
    }

    @JavascriptInterface
    fun sazumi_inspect_apk_deep(targetPackage: String) {
        scope.launch(Dispatchers.IO) {
            val result = TargetAppFontInspector.inspectAppAndSystemFonts(activity, targetPackage)
            MirageSessionStore.cachePreviewFonts(result.fonts)
            val ts = System.currentTimeMillis()
            val fontsArr = org.json.JSONArray()
            for (f in result.fonts) {
                fontsArr.put(f.toJson(ts))
            }
            val payload = JSONObject().apply {
                put("sazumi_app_name", result.appName)
                put("sazumi_package", result.packageName)
                put("sazumi_version", result.versionName)
                put("sazumi_framework", result.framework)
                put("sazumi_apk_font_count", result.fonts.count { it.source == "apk" })
                put("sazumi_sys_font_count", result.fonts.count { it.source == "system" })
                put("sazumi_fonts", fontsArr)
            }.toString()
            val quoted = JSONObject.quote(payload)
            withContext(Dispatchers.Main) {
                webView.evaluateJavascript(
                    "window.sazumi_on_apk_deep_inspect && window.sazumi_on_apk_deep_inspect($quoted);",
                    null
                )
            }
        }
    }

    @JavascriptInterface
    fun sazumi_launch_sandbox_capture() {
        scope.launch(Dispatchers.Default) {
            val dm = activity.resources.displayMetrics
            val w = dm.widthPixels.coerceAtLeast(1080)
            val h = dm.heightPixels.coerceAtLeast(2200)
            val bmp = generateSandboxBitmap(w, h, dm.density)
            val out = ByteArrayOutputStream(bmp.byteCount / 6)
            bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
            val sessionId = UUID.randomUUID().toString()
            val now = System.currentTimeMillis()
            val fontResult = TargetAppFontInspector.inspectAppAndSystemFonts(activity, "com.sazumi.sandbox")
            val nodes = DualInspectorFusionEngine.inspect(bmp, emptyList(), "com.sazumi.sandbox")
            val session = MirageFrameSession(
                sessionId = sessionId,
                timestampMs = now,
                width = w,
                height = h,
                density = dm.density,
                targetPackage = "com.sazumi.sandbox",
                targetAppName = fontResult.appName,
                captureMethod = "sandbox_ocr",
                pngBytes = out.toByteArray(),
                nodes = nodes,
                extractedFonts = fontResult.fonts,
                inspectionReady = true
            )
            MirageSessionStore.updateSession(session, bmp)
            withContext(Dispatchers.Main) {
                val intent = Intent(activity, MirageCanvasActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NO_ANIMATION)
                }
                activity.startActivity(intent)
            }
        }
    }

    @JavascriptInterface
    fun sazumi_export_begin(exportMode: String) {
        synchronized(exportBuffer) {
            pendingExportMode = exportMode
            exportBuffer.setLength(0)
        }
    }

    @JavascriptInterface
    fun sazumi_export_chunk(base64Chunk: String) {
        synchronized(exportBuffer) {
            exportBuffer.append(base64Chunk)
        }
    }

    @JavascriptInterface
    fun sazumi_export_commit() {
        val rawBase64: String
        val targetMode: String
        synchronized(exportBuffer) {
            rawBase64 = exportBuffer.toString()
            targetMode = pendingExportMode
            exportBuffer.setLength(0)
        }

        scope.launch(Dispatchers.IO) {
            val bytes = try {
                Base64.decode(rawBase64, Base64.DEFAULT)
            } catch (_: Exception) {
                null
            }
            if (bytes == null || bytes.isEmpty()) {
                dispatchExportCallback(false, "Empty mirage frame")
                return@launch
            }

            when (targetMode) {
                "gallery" -> {
                    val savedName = savePngToGallery(bytes)
                    if (savedName != null) {
                        dispatchExportCallback(true, savedName)
                    } else {
                        dispatchExportCallback(false, "Storage save unavailable")
                    }
                }
                "share" -> {
                    val uri = saveTempSharePng(bytes)
                    if (uri != null) {
                        withContext(Dispatchers.Main) {
                            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "image/png"
                                putExtra(Intent.EXTRA_STREAM, uri)
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            }
                            activity.startActivity(Intent.createChooser(shareIntent, "CatMirage"))
                        }
                        dispatchExportCallback(true, "Share sheet opened")
                    } else {
                        dispatchExportCallback(false, "Share file error")
                    }
                }
                "overlay_lock" -> {
                    if (!Settings.canDrawOverlays(activity)) {
                        dispatchExportCallback(false, "Overlay permission required")
                        return@launch
                    }
                    val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    if (decoded != null) {
                        MirageSessionStore.setMirageLockBitmap(decoded)
                        withContext(Dispatchers.Main) {
                            val svc = Intent(activity, CatMirageProjectionService::class.java).apply {
                                action = CatMirageProjectionService.ACTION_SHOW_LOCK_OVERLAY
                            }
                            ContextCompat.startForegroundService(activity, svc)
                            activity.moveTaskToBack(true)
                        }
                        dispatchExportCallback(true, "Mirage locked over screen")
                    } else {
                        dispatchExportCallback(false, "Decode error")
                    }
                }
                else -> dispatchExportCallback(false, "Unknown export mode")
            }
        }
    }

    private suspend fun dispatchExportCallback(ok: Boolean, message: String) {
        val json = JSONObject().apply {
            put("sazumi_ok", ok)
            put("sazumi_message", message)
        }.toString()
        val quoted = JSONObject.quote(json)
        withContext(Dispatchers.Main) {
            webView.evaluateJavascript("window.sazumi_on_export_done && window.sazumi_on_export_done($quoted);", null)
        }
    }

    private fun savePngToGallery(bytes: ByteArray): String? {
        val fileName = "CatMirage_${System.currentTimeMillis()}.png"
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
                    put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                    put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/CatMirage")
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }
                val resolver = activity.contentResolver
                val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                    ?: return null
                resolver.openOutputStream(uri)?.use { stream ->
                    stream.write(bytes)
                }
                values.clear()
                values.put(MediaStore.Images.Media.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                "Pictures/CatMirage/$fileName"
            } else {
                val dir = File(
                    activity.getExternalFilesDir(Environment.DIRECTORY_PICTURES),
                    "CatMirage"
                ).apply { mkdirs() }
                val outFile = File(dir, fileName)
                FileOutputStream(outFile).use { it.write(bytes) }
                outFile.absolutePath
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun saveTempSharePng(bytes: ByteArray): Uri? {
        return try {
            val dir = File(activity.cacheDir, "sazumi_exports").apply { mkdirs() }
            val file = File(dir, "catmirage_share.png")
            FileOutputStream(file).use { it.write(bytes) }
            FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
        } catch (_: Exception) {
            null
        }
    }

    private fun generateSandboxBitmap(w: Int, h: Int, density: Float): Bitmap {
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val bgPaint = Paint().apply {
            shader = LinearGradient(
                0f, 0f, 0f, h.toFloat(),
                intArrayOf(Color.parseColor("#0A0C12"), Color.parseColor("#060608")),
                null,
                Shader.TileMode.CLAMP
            )
        }
        c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), bgPaint)

        val pad = 26f * density
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = Typeface.create("sans-serif", Typeface.NORMAL)
        }

        textPaint.color = Color.parseColor("#E6EAF2")
        textPaint.textSize = 14f * density
        c.drawText("09:41", pad, 44f * density, textPaint)
        textPaint.textAlign = Paint.Align.RIGHT
        c.drawText("5G  98%", w - pad, 44f * density, textPaint)

        textPaint.textAlign = Paint.Align.LEFT
        textPaint.color = Color.parseColor("#8D95A5")
        textPaint.textSize = 13f * density
        c.drawText("TOTAL LIQUIDITY", pad, 128f * density, textPaint)

        textPaint.typeface = Typeface.create("sans-serif", Typeface.BOLD)
        textPaint.color = Color.parseColor("#FFFFFF")
        textPaint.textSize = 44f * density
        c.drawText("$48,920.45", pad, 182f * density, textPaint)

        textPaint.typeface = Typeface.create("sans-serif", Typeface.NORMAL)
        textPaint.color = Color.parseColor("#4ADE80")
        textPaint.textSize = 15f * density
        c.drawText("+$3,412.80  (+7.49%)", pad, 214f * density, textPaint)

        val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(24, 255, 255, 255)
            strokeWidth = 1f * density
        }
        val rows = listOf(
            Triple("SOL", "142.80 SOL", "$24,847.20"),
            Triple("ETH", "4.65 ETH", "$14,415.00"),
            Triple("USDC", "9,658.25 USDC", "$9,658.25"),
            Triple("BTC", "0.042 BTC", "$4,012.50")
        )
        var y = 290f * density
        for ((sym, qty, usd) in rows) {
            c.drawLine(pad, y - 34f * density, w - pad, y - 34f * density, linePaint)
            textPaint.textAlign = Paint.Align.LEFT
            textPaint.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            textPaint.color = Color.parseColor("#F4F5F8")
            textPaint.textSize = 18f * density
            c.drawText(sym, pad, y, textPaint)

            textPaint.typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            textPaint.color = Color.parseColor("#8A91A0")
            textPaint.textSize = 13f * density
            c.drawText(qty, pad, y + 20f * density, textPaint)

            textPaint.textAlign = Paint.Align.RIGHT
            textPaint.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            textPaint.color = Color.parseColor("#FFFFFF")
            textPaint.textSize = 18f * density
            c.drawText(usd, w - pad, y + 4f * density, textPaint)
            y += 86f * density
        }

        val pillRect = RectF(pad, h - 132f * density, w - pad, h - 78f * density)
        val pillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#181A20")
        }
        c.drawRoundRect(pillRect, 27f * density, 27f * density, pillPaint)
        textPaint.textAlign = Paint.Align.CENTER
        textPaint.color = Color.parseColor("#D9DEE8")
        textPaint.textSize = 14f * density
        c.drawText("Instant Transfer  $1,250.00", w * 0.5f, h - 100f * density, textPaint)

        return bmp
    }
}
