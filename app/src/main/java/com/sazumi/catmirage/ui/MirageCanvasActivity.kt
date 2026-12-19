package com.sazumi.catmirage.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.sazumi.catmirage.bridge.SazumiAssetServer
import com.sazumi.catmirage.bridge.SazumiWebBridge
import com.sazumi.catmirage.model.MirageFrameSession
import com.sazumi.catmirage.service.CatMirageProjectionService
import com.sazumi.catmirage.state.MirageSessionStore
import org.json.JSONObject

class MirageCanvasActivity : AppCompatActivity(), MirageSessionStore.Listener {

    private lateinit var webView: WebView
    private lateinit var bridge: SazumiWebBridge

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
            onRequestImportImage = {},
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

    private fun finishWithoutTransition() {
        finish()
        EdgeToEdgeHelper.disableTransitions(this)
    }
}
