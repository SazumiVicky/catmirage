package com.sazumi.catmirage.model

import org.json.JSONArray
import org.json.JSONObject

enum class NodeSource(val code: String) {
    DUAL("dual"),
    A11Y("a11y"),
    OCR("ocr"),
    MANUAL("manual")
}

enum class NodeKind(val code: String) {
    CURRENCY("currency"),
    NUMBER("number"),
    PERCENT("percent"),
    TIME("time"),
    TEXT("text")
}

data class RawTextNode(
    val text: String,
    val left: Int,
    val top: Int,
    val right: Int,
    val bottom: Int,
    val source: NodeSource,
    val viewId: String? = null,
    val className: String? = null,
    val packageName: String? = null
) {
    val width: Int get() = (right - left).coerceAtLeast(0)
    val height: Int get() = (bottom - top).coerceAtLeast(0)
    val area: Int get() = width * height
}

data class ExtractedFontAsset(
    val id: String,
    val displayName: String,
    val familyName: String,
    val weight: Int,
    val isItalic: Boolean,
    val isVariable: Boolean,
    val source: String,
    val extension: String,
    val bytes: ByteArray
) {
    fun toJson(timestampMs: Long): JSONObject = JSONObject().apply {
        put("sazumi_font_id", id)
        put("sazumi_display_name", displayName)
        put("sazumi_family_name", familyName)
        put("sazumi_weight", weight)
        put("sazumi_italic", isItalic)
        put("sazumi_is_variable", isVariable)
        put("sazumi_source", source)
        put("sazumi_url", "https://appassets.androidplatform.net/sazumi_live_fonts/$id.$extension?ts=$timestampMs")
    }
}

data class SampledStyle(
    val bgHex: String,
    val bgTopHex: String,
    val bgBottomHex: String,
    val fgHex: String,
    val estimatedFontPx: Float,
    val estimatedWeight: Int,
    val align: String,
    val isGradientBg: Boolean,
    val inkLeft: Int,
    val inkTop: Int,
    val inkRight: Int,
    val inkBottom: Int,
    val baselineY: Float,
    val strokePx: Float,
    val bgVariance: Float
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("sazumi_bg_hex", bgHex)
        put("sazumi_bg_top_hex", bgTopHex)
        put("sazumi_bg_bottom_hex", bgBottomHex)
        put("sazumi_fg_hex", fgHex)
        put("sazumi_font_px", estimatedFontPx.toDouble())
        put("sazumi_font_weight", estimatedWeight)
        put("sazumi_align", align)
        put("sazumi_is_gradient", isGradientBg)
        put("sazumi_ink_left", inkLeft)
        put("sazumi_ink_top", inkTop)
        put("sazumi_ink_right", inkRight)
        put("sazumi_ink_bottom", inkBottom)
        put("sazumi_baseline_y", baselineY.toDouble())
        put("sazumi_stroke_px", strokePx.toDouble())
        put("sazumi_bg_variance", bgVariance.toDouble())
    }
}

data class MirageNode(
    val id: String,
    val originalText: String,
    val left: Int,
    val top: Int,
    val right: Int,
    val bottom: Int,
    val source: NodeSource,
    val kind: NodeKind,
    val viewId: String?,
    val packageName: String?,
    val style: SampledStyle
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("sazumi_id", id)
        put("sazumi_text", originalText)
        put("sazumi_left", left)
        put("sazumi_top", top)
        put("sazumi_right", right)
        put("sazumi_bottom", bottom)
        put("sazumi_source", source.code)
        put("sazumi_kind", kind.code)
        put("sazumi_view_id", viewId ?: "")
        put("sazumi_package", packageName ?: "")
        put("sazumi_style", style.toJson())
    }
}

data class MirageFrameSession(
    val sessionId: String,
    val timestampMs: Long,
    val width: Int,
    val height: Int,
    val density: Float,
    val targetPackage: String,
    val targetAppName: String,
    val targetFramework: String = "",
    val captureMethod: String,
    val pngBytes: ByteArray,
    val nodes: List<MirageNode>,
    val extractedFonts: List<ExtractedFontAsset>,
    val inspectionReady: Boolean
) {
    fun toMetaJson(): JSONObject = JSONObject().apply {
        put("sazumi_session_id", sessionId)
        put("sazumi_timestamp", timestampMs)
        put("sazumi_width", width)
        put("sazumi_height", height)
        put("sazumi_density", density.toDouble())
        put("sazumi_package", targetPackage)
        put("sazumi_app_name", targetAppName)
        put("sazumi_framework", targetFramework)
        put("sazumi_capture_method", captureMethod)
        put("sazumi_inspection_ready", inspectionReady)
        put("sazumi_image_url", "https://appassets.androidplatform.net/sazumi_capture/frozen.png?ts=$timestampMs")
        val arr = JSONArray()
        for (node in nodes) {
            arr.put(node.toJson())
        }
        put("sazumi_nodes", arr)
        val fArr = JSONArray()
        for (font in extractedFonts) {
            fArr.put(font.toJson(timestampMs))
        }
        put("sazumi_extracted_fonts", fArr)
    }
}
