package com.sazumi.catmirage.ui

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.sazumi.catmirage.bridge.SazumiAssetServer
import com.sazumi.catmirage.bridge.SazumiWebBridge
import com.sazumi.catmirage.engine.DualInspectorFusionEngine
import com.sazumi.catmirage.engine.TargetAppFontInspector
import com.sazumi.catmirage.engine.VisualAppFingerprintEngine
import com.sazumi.catmirage.model.MirageFrameSession
import com.sazumi.catmirage.service.CatMirageProjectionService
import com.sazumi.catmirage.state.MirageSessionStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.UUID

class MainActivity : AppCompatActivity(), MirageSessionStore.Listener {

    private lateinit var webView: WebView
    private lateinit var bridge: SazumiWebBridge
    private var freezeAfterProjection = false
    private var showPillAfterProjection = true

    private val projectionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val shouldFreeze = freezeAfterProjection
            val showPill = showPillAfterProjection
            val svc = Intent(this, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_START_PROJECTION
                putExtra(CatMirageProjectionService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(CatMirageProjectionService.EXTRA_RESULT_DATA, result.data)
                putExtra(CatMirageProjectionService.EXTRA_FREEZE_AFTER_ARM, shouldFreeze)
                putExtra(CatMirageProjectionService.EXTRA_SHOW_PILL, showPill)
            }
            ContextCompat.startForegroundService(this, svc)
            if (shouldFreeze) {
                moveTaskToBack(true)
            }
        }
        freezeAfterProjection = false
        showPillAfterProjection = true
        pushRuntimeStatusToWeb()
    }

    private val notificationLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        pushRuntimeStatusToWeb()
    }

    private val imageImportLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            processImportedScreenshot(uri)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        EdgeToEdgeHelper.applyObsidianEdgeToEdge(this, hideSystemBars = false)

        val assetLoader = SazumiAssetServer.createLoader(this)
        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#060608"))
            overScrollMode = WebView.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.cacheMode = WebSettings.LOAD_NO_CACHE
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    pushRuntimeStatusToWeb()
                }
            }
        }

        bridge = SazumiWebBridge(
            activity = this,
            webView = webView,
            scope = lifecycleScope,
            mode = "hub",
            onRequestProjection = { freezeNow, showPill ->
                freezeAfterProjection = freezeNow
                showPillAfterProjection = showPill
                val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                val captureIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    mgr.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
                } else {
                    mgr.createScreenCaptureIntent()
                }
                projectionLauncher.launch(captureIntent)
            },
            onRequestNotifications = {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    notificationLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            },
            onRequestImportImage = {
                imageImportLauncher.launch("image/*")
            },
            onCloseCanvas = {
                finish()
            }
        )

        webView.addJavascriptInterface(bridge, "sazumi_bridge")
        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/sazumi_app/index.html?mode=hub")
        MirageSessionStore.addListener(this)
        handleIncomingShareIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingShareIntent(intent)
    }

    private fun handleIncomingShareIntent(incoming: Intent?) {
        if (incoming?.action != Intent.ACTION_SEND) return
        if (incoming.type?.startsWith("image/") != true) return
        val uri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            incoming.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
            @Suppress("DEPRECATION")
            incoming.getParcelableExtra(Intent.EXTRA_STREAM)
        } ?: return
        incoming.action = Intent.ACTION_MAIN
        processImportedScreenshot(uri)
    }

    override fun onResume() {
        super.onResume()
        if (MirageSessionStore.isServiceArmed()) {
            startService(
                Intent(this, CatMirageProjectionService::class.java).apply {
                    action = CatMirageProjectionService.ACTION_CLEAR_FRAME_CACHE
                }
            )
        }
        pushRuntimeStatusToWeb()
    }

    override fun onDestroy() {
        MirageSessionStore.removeListener(this)
        webView.destroy()
        super.onDestroy()
    }

    override fun onSazumiSessionUpdated(session: MirageFrameSession?) {
        pushRuntimeStatusToWeb()
    }

    override fun onSazumiRuntimeChanged() {
        pushRuntimeStatusToWeb()
    }

    private fun processImportedScreenshot(uri: Uri) {
        lifecycleScope.launch(Dispatchers.IO) {
            val decoded = try {
                contentResolver.openInputStream(uri)?.use { stream ->
                    BitmapFactory.decodeStream(stream)
                }
            } catch (_: Exception) {
                null
            } ?: return@launch

            val bmp = if (decoded.config != Bitmap.Config.ARGB_8888) {
                val copy = decoded.copy(Bitmap.Config.ARGB_8888, false)
                decoded.recycle()
                copy
            } else {
                decoded
            }

            val out = ByteArrayOutputStream(bmp.byteCount / 6)
            bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
            val pngBytes = out.toByteArray()
            val sessionId = UUID.randomUUID().toString()
            val now = System.currentTimeMillis()
            val pinnedPkg = MirageSessionStore.pinnedTargetPackage()
            val initPkg = pinnedPkg.ifBlank { "android.system" }

            val initialSession = MirageFrameSession(
                sessionId = sessionId,
                timestampMs = now,
                width = bmp.width,
                height = bmp.height,
                density = resources.displayMetrics.density,
                targetPackage = initPkg,
                targetAppName = if (pinnedPkg.isNotBlank()) MirageSessionStore.pinnedTargetAppName() else "Analyzing...",
                captureMethod = "gallery_import",
                pngBytes = pngBytes,
                nodes = emptyList(),
                extractedFonts = emptyList(),
                inspectionReady = false
            )
            MirageSessionStore.updateSession(initialSession, bmp)

            withContext(Dispatchers.Main) {
                val intent = Intent(this@MainActivity, MirageCanvasActivity::class.java).apply {
                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_CLEAR_TASK or
                            Intent.FLAG_ACTIVITY_NO_ANIMATION
                    )
                }
                startActivity(intent)
            }

            val (fusedNodes, fontResult) = if (pinnedPkg.isNotBlank()) {
                coroutineScope {
                    val ocrJob = async(Dispatchers.Default) {
                        DualInspectorFusionEngine.inspect(bmp, emptyList(), initPkg)
                    }
                    val fontJob = async(Dispatchers.IO) {
                        TargetAppFontInspector.inspectAppAndSystemFonts(this@MainActivity, pinnedPkg)
                    }
                    ocrJob.await() to fontJob.await()
                }
            } else {
                val nodes = DualInspectorFusionEngine.inspect(bmp, emptyList(), initPkg)
                val resolvedPkg = VisualAppFingerprintEngine.identifyInstalledPackageFromOcr(
                    this@MainActivity,
                    nodes
                ) ?: "android.system"
                val fonts = TargetAppFontInspector.inspectAppAndSystemFonts(this@MainActivity, resolvedPkg)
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
        }
    }

    private fun pushRuntimeStatusToWeb() {
        if (!::webView.isInitialized || !::bridge.isInitialized) return
        val status = JSONObject.quote(bridge.sazumi_get_status())
        runOnUiThread {
            webView.evaluateJavascript(
                "window.sazumi_on_runtime_update && window.sazumi_on_runtime_update($status);",
                null
            )
        }
    }
}
