package com.sazumi.catmirage.bridge

import android.content.Context
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import com.sazumi.catmirage.state.MirageSessionStore
import java.io.ByteArrayInputStream

object SazumiAssetServer {

    fun createLoader(context: Context): WebViewAssetLoader {
        return WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .addPathHandler("/sazumi_capture/", CapturePathHandler())
            .addPathHandler("/sazumi_live_fonts/", LiveFontPathHandler())
            .build()
    }

    private class CapturePathHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            if (path == "frozen.png" || path.startsWith("frozen.png?")) {
                val session = MirageSessionStore.currentSession() ?: return null
                val headers = mapOf(
                    "Cache-Control" to "no-store, no-cache, must-revalidate",
                    "Pragma" to "no-cache",
                    "Access-Control-Allow-Origin" to "*"
                )
                return WebResourceResponse(
                    "image/png",
                    null,
                    200,
                    "OK",
                    headers,
                    ByteArrayInputStream(session.pngBytes)
                )
            }
            return null
        }
    }

    private class LiveFontPathHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            val clean = path.substringBefore('?')
            val id = clean.substringBeforeLast('.')
            val asset = MirageSessionStore.getExtractedFont(id) ?: return null
            val mime = when (asset.extension) {
                "otf" -> "font/otf"
                "woff2" -> "font/woff2"
                "woff" -> "font/woff"
                else -> "font/ttf"
            }
            val headers = mapOf(
                "Cache-Control" to "no-store, no-cache, must-revalidate",
                "Access-Control-Allow-Origin" to "*"
            )
            return WebResourceResponse(
                mime,
                null,
                200,
                "OK",
                headers,
                ByteArrayInputStream(asset.bytes)
            )
        }
    }
}
