package com.sazumi.catmirage.ui

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.media.projection.MediaProjectionManager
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
import com.sazumi.catmirage.model.MirageFrameSession
import com.sazumi.catmirage.service.CatMirageProjectionService
import com.sazumi.catmirage.state.MirageSessionStore
import org.json.JSONObject

class MainActivity : AppCompatActivity(), MirageSessionStore.Listener {

    private lateinit var webView: WebView
    private lateinit var bridge: SazumiWebBridge
    private var freezeAfterProjection = false

    private val projectionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val shouldFreeze = freezeAfterProjection
            val svc = Intent(this, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_START_PROJECTION
                putExtra(CatMirageProjectionService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(CatMirageProjectionService.EXTRA_RESULT_DATA, result.data)
                putExtra(CatMirageProjectionService.EXTRA_FREEZE_AFTER_ARM, shouldFreeze)
            }
            ContextCompat.startForegroundService(this, svc)
            if (shouldFreeze) {
                moveTaskToBack(true)
            }
        }
        freezeAfterProjection = false
        pushRuntimeStatusToWeb()
    }

    private val notificationLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        pushRuntimeStatusToWeb()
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
            onRequestProjection = { freezeNow ->
                freezeAfterProjection = freezeNow
                val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                projectionLauncher.launch(mgr.createScreenCaptureIntent())
            },
            onRequestNotifications = {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    notificationLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            },
            onCloseCanvas = {
                finish()
            }
        )

        webView.addJavascriptInterface(bridge, "sazumi_bridge")
        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/sazumi_app/index.html?mode=hub")
        MirageSessionStore.addListener(this)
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
