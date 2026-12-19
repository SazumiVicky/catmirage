package com.sazumi.catmirage.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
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
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.UUID

class MirageCanvasActivity : AppCompatActivity(), MirageSessionStore.Listener {

    private lateinit var webView: WebView
    private lateinit var bridge: SazumiWebBridge

    private val imageImportLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            importScreenshotIntoCanvas(uri)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        EdgeToEdgeHelper.disableTransitions(this)
        EdgeToEdgeHelper.applyObsidianEdgeToEdge(this, hideSystemBars = true)

        val assetLoader = SazumiAssetServer.createLoader(this)
        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#060608"))
            overScrollMode = WebView.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.cacheMode = WebSettings.LOAD_NO_CACHE
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    pushSessionToWeb(MirageSessionStore.currentSession())
                }
            }
        }

        bridge = SazumiWebBridge(
            activity = this,
            webView = webView,
            scope = lifecycleScope,
            mode = "canvas",
            onRequestProjection = { _, _ -> },
            onRequestNotifications = {},
            onRequestImportImage = {
                imageImportLauncher.launch("image/*")
            },
            onCloseCanvas = {
                finishWithoutTransition()
            }
        )

        webView.addJavascriptInterface(bridge, "sazumi_bridge")
        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/sazumi_app/index.html?mode=canvas")

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    webView.evaluateJavascript(
                        "window.sazumi_handle_back ? window.sazumi_handle_back() : false;"
                    ) { result ->
                        if (result != "true") {
                            finishWithoutTransition()
                        }
                    }
                }
            }
        )

        MirageSessionStore.addListener(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        EdgeToEdgeHelper.disableTransitions(this)
        EdgeToEdgeHelper.applyObsidianEdgeToEdge(this, hideSystemBars = true)
        pushSessionToWeb(MirageSessionStore.currentSession())
    }

    override fun onDestroy() {
        MirageSessionStore.removeListener(this)
        if (MirageSessionStore.isServiceArmed() &&
            !MirageSessionStore.isMirageLocked() &&
            MirageSessionStore.isPillPreferred()
        ) {
            val svc = Intent(this, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_SET_RETICLE_VISIBLE
                putExtra(CatMirageProjectionService.EXTRA_RETICLE_VISIBLE, true)
            }
            startService(svc)
        }
        webView.destroy()
        super.onDestroy()
    }

    override fun onSazumiSessionUpdated(session: MirageFrameSession?) {
        pushSessionToWeb(session)
    }

    override fun onSazumiRuntimeChanged() {
    }

    private fun pushSessionToWeb(session: MirageFrameSession?) {
        if (!::webView.isInitialized || session == null) return
        val quoted = JSONObject.quote(session.toMetaJson().toString())
        runOnUiThread {
            webView.evaluateJavascript(
                "window.sazumi_on_session_update && window.sazumi_on_session_update($quoted);",
                null
            )
        }
    }

    private fun importScreenshotIntoCanvas(uri: Uri) {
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
            val pinnedPkg = MirageSessionStore.pinnedTargetPackage()
            val initPkg = pinnedPkg.ifBlank { "android.system" }

            val initialSession = MirageFrameSession(
                sessionId = sessionId,
                timestampMs = System.currentTimeMillis(),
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

            val (fusedNodes, fontResult) = if (pinnedPkg.isNotBlank()) {
                coroutineScope {
                    val ocrJob = async(Dispatchers.Default) {
                        DualInspectorFusionEngine.inspect(bmp, emptyList(), initPkg)
                    }
                    val fontJob = async(Dispatchers.IO) {
                        TargetAppFontInspector.inspectAppAndSystemFonts(this@MirageCanvasActivity, pinnedPkg)
                    }
                    ocrJob.await() to fontJob.await()
                }
            } else {
                val nodes = DualInspectorFusionEngine.inspect(bmp, emptyList(), initPkg)
                val resolvedPkg = VisualAppFingerprintEngine.identifyInstalledPackageFromOcr(
                    this@MirageCanvasActivity,
                    nodes
                ) ?: "android.system"
                val fonts = TargetAppFontInspector.inspectAppAndSystemFonts(this@MirageCanvasActivity, resolvedPkg)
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

    private fun finishWithoutTransition() {
        finish()
        EdgeToEdgeHelper.disableTransitions(this)
    }
}
