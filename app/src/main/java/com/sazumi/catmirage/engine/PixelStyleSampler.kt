package com.sazumi.catmirage.engine

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Rect
import com.sazumi.catmirage.model.SampledStyle
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sqrt

object PixelStyleSampler {

    fun sample(bitmap: Bitmap, rect: Rect, text: String = ""): SampledStyle {
        val bw = bitmap.width
        val bh = bitmap.height
        val l = rect.left.coerceIn(0, bw - 1)
        val t = rect.top.coerceIn(0, bh - 1)
        val r = rect.right.coerceIn(l + 1, bw)
        val b = rect.bottom.coerceIn(t + 1, bh)
        val w = (r - l).coerceAtLeast(1)
        val h = (b - t).coerceAtLeast(1)

        val topPixels = ArrayList<Int>(48)
        val bottomPixels = ArrayList<Int>(48)
        val sidePixels = ArrayList<Int>(48)

        val borderStepX = max(1, w / 36)
        val topY1 = (t - 2).coerceIn(0, bh - 1)
        val topY2 = (t - 4).coerceIn(0, bh - 1)
        val botY1 = (b + 1).coerceIn(0, bh - 1)
        val botY2 = (b + 3).coerceIn(0, bh - 1)
        var bx = l
        while (bx < r) {
            topPixels.add(bitmap.getPixel(bx, topY1))
            topPixels.add(bitmap.getPixel(bx, topY2))
            bottomPixels.add(bitmap.getPixel(bx, botY1))
            bottomPixels.add(bitmap.getPixel(bx, botY2))
            bx += borderStepX
        }

        val borderStepY = max(1, h / 16)
        val leftX = (l - 2).coerceIn(0, bw - 1)
        val rightX = (r + 1).coerceIn(0, bw - 1)
        var by = t
        while (by < b) {
            sidePixels.add(bitmap.getPixel(leftX, by))
            sidePixels.add(bitmap.getPixel(rightX, by))
            by += borderStepY
        }

        val allBorder = ArrayList<Int>(topPixels.size + bottomPixels.size + sidePixels.size)
        allBorder.addAll(topPixels)
        allBorder.addAll(bottomPixels)
        allBorder.addAll(sidePixels)

        val bgColor = medianColor(allBorder)
        val bgTopColor = medianColor(if (topPixels.isNotEmpty()) topPixels else allBorder)
        val bgBottomColor = medianColor(if (bottomPixels.isNotEmpty()) bottomPixels else allBorder)
        val isGradient = colorDistance(bgTopColor, bgBottomColor) > 12.0

        val pixels = IntArray(w * h)
        bitmap.getPixels(pixels, 0, w, l, t, w, h)

        val dists = FloatArray(w * h)
        var maxDist = 0f
        for (i in pixels.indices) {
            val row = i / w
            val ty = if (h > 1) row.toFloat() / (h - 1).toFloat() else 0.5f
            val localBg = if (isGradient) lerpColor(bgTopColor, bgBottomColor, ty) else bgColor
            val d = colorDistance(pixels[i], localBg).toFloat()
            dists[i] = d
            if (d > maxDist) maxDist = d
        }

        val inkThreshold = (maxDist * 0.34f).coerceIn(24f, 62f)
        val strongThreshold = (maxDist * 0.62f).coerceIn(32f, 110f)

        var minInkX = w
        var maxInkX = -1
        var minInkY = h
        var maxInkY = -1
        val coreColors = ArrayList<Pair<Float, Int>>(256)
        val isInk = BooleanArray(w * h)

        for (y in 0 until h) {
            val rowOff = y * w
            for (x in 0 until w) {
                val idx = rowOff + x
                val d = dists[idx]
                if (d >= inkThreshold) {
                    isInk[idx] = true
                    if (x < minInkX) minInkX = x
                    if (x > maxInkX) maxInkX = x
                    if (y < minInkY) minInkY = y
                    if (y > maxInkY) maxInkY = y
                    if (d >= strongThreshold) {
                        coreColors.add(d to pixels[idx])
                    }
                }
            }
        }

        val fgColor = if (coreColors.isNotEmpty()) {
            coreColors.sortByDescending { it.first }
            val topSlice = max(1, (coreColors.size * 0.22f).roundToInt()).coerceAtMost(120)
            medianColor(coreColors.take(topSlice).map { it.second })
        } else {
            val luma = luminance(bgColor)
            if (luma > 132.0) Color.rgb(18, 18, 22) else Color.rgb(245, 245, 248)
        }

        val hasTightInk = maxInkX >= minInkX && maxInkY >= minInkY
        val inkLeft = if (hasTightInk) l + minInkX else l
        val inkTop = if (hasTightInk) t + minInkY else t
        val inkRight = if (hasTightInk) l + maxInkX + 1 else r
        val inkBottom = if (hasTightInk) t + maxInkY + 1 else b
        val inkHeight = (inkBottom - inkTop).coerceAtLeast(6)

        val heightProfile = classifyGlyphProfile(text)
        val rawFontPx = (inkHeight.toFloat() / heightProfile.totalRatio).coerceIn(9f, h * 1.45f)
        val baselineY = inkTop.toFloat() + rawFontPx * heightProfile.ascentRatio

        val strokeRuns = ArrayList<Int>(256)
        if (hasTightInk) {
            val scanTop = minInkY + ((maxInkY - minInkY) * 0.16f).roundToInt()
            val scanBot = minInkY + ((maxInkY - minInkY) * 0.84f).roundToInt()
            val maxValidStem = max(2, (rawFontPx * 0.34f).roundToInt())
            for (y in scanTop..scanBot) {
                val rowOff = y * w
                var run = 0
                for (x in minInkX..maxInkX) {
                    if (isInk[rowOff + x]) {
                        run++
                    } else if (run > 0) {
                        if (run <= maxValidStem) strokeRuns.add(run)
                        run = 0
                    }
                }
                if (run in 1..maxValidStem) strokeRuns.add(run)
            }
        }

        val strokePx = if (strokeRuns.isNotEmpty()) {
            strokeRuns.sort()
            strokeRuns[(strokeRuns.size * 0.50f).roundToInt().coerceIn(0, strokeRuns.lastIndex)].toFloat()
        } else {
            rawFontPx * 0.085f
        }

        val strokeRatio = strokePx / rawFontPx.coerceAtLeast(1f)
        val estimatedWeight = when {
            strokeRatio >= 0.168f -> 800
            strokeRatio >= 0.132f -> 700
            strokeRatio >= 0.105f -> 600
            strokeRatio >= 0.084f -> 500
            strokeRatio >= 0.062f -> 400
            else -> 300
        }

        val leftPad = if (hasTightInk) minInkX else 0
        val rightPad = if (hasTightInk) (w - 1 - maxInkX) else 0
        val align = when {
            leftPad > w * 0.16f && rightPad < w * 0.14f -> "right"
            abs(leftPad - rightPad) < w * 0.12f && leftPad > w * 0.14f -> "center"
            else -> "left"
        }

        return SampledStyle(
            bgHex = toHex(bgColor),
            bgTopHex = toHex(bgTopColor),
            bgBottomHex = toHex(bgBottomColor),
            fgHex = toHex(fgColor),
            estimatedFontPx = (rawFontPx * 10f).roundToInt() / 10f,
            estimatedWeight = estimatedWeight,
            align = align,
            isGradientBg = isGradient,
            inkLeft = inkLeft,
            inkTop = inkTop,
            inkRight = inkRight,
            inkBottom = inkBottom,
            baselineY = (baselineY * 10f).roundToInt() / 10f,
            strokePx = (strokePx * 10f).roundToInt() / 10f,
            isItalic = false,
            isMono = false
        )
    }

    fun samplePointHex(bitmap: Bitmap, x: Int, y: Int): String {
        val cx = x.coerceIn(0, bitmap.width - 1)
        val cy = y.coerceIn(0, bitmap.height - 1)
        return toHex(bitmap.getPixel(cx, cy))
    }

    private data class GlyphProfile(val ascentRatio: Float, val totalRatio: Float)

    private fun classifyGlyphProfile(raw: String): GlyphProfile {
        val text = raw.trim()
        if (text.isEmpty()) return GlyphProfile(0.715f, 0.72f)
        var hasCapOrDigit = false
        var hasAscender = false
        var hasDescender = false
        var hasCommaOrParen = false
        var hasLower = false

        for (ch in text) {
            when {
                ch in 'A'..'Z' || ch in '0'..'9' || ch in "\$€£¥₹₩₿%#+/@&" -> hasCapOrDigit = true
                ch in "bdfhklt" -> {
                    hasAscender = true
                    hasLower = true
                }
                ch in "gjpqy" -> {
                    hasDescender = true
                    hasLower = true
                }
                ch in ",;()[]" -> hasCommaOrParen = true
                ch in 'a'..'z' -> hasLower = true
            }
        }

        val topRatio = when {
            hasAscender -> 0.745f
            hasCapOrDigit -> 0.715f
            hasLower -> 0.530f
            else -> 0.715f
        }
        val descRatio = when {
            hasDescender -> 0.215f
            hasCommaOrParen -> 0.115f
            else -> 0.0f
        }
        return GlyphProfile(topRatio, (topRatio + descRatio).coerceAtLeast(0.45f))
    }

    private fun lerpColor(a: Int, b: Int, t: Float): Int {
        val r = (Color.red(a) + (Color.red(b) - Color.red(a)) * t).roundToInt().coerceIn(0, 255)
        val g = (Color.green(a) + (Color.green(b) - Color.green(a)) * t).roundToInt().coerceIn(0, 255)
        val bl = (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t).roundToInt().coerceIn(0, 255)
        return Color.rgb(r, g, bl)
    }

    private fun medianColor(colors: List<Int>): Int {
        if (colors.isEmpty()) return Color.rgb(16, 16, 20)
        val rs = IntArray(colors.size)
        val gs = IntArray(colors.size)
        val bs = IntArray(colors.size)
        for (i in colors.indices) {
            val c = colors[i]
            rs[i] = Color.red(c)
            gs[i] = Color.green(c)
            bs[i] = Color.blue(c)
        }
        rs.sort()
        gs.sort()
        bs.sort()
        val mid = colors.size / 2
        return Color.rgb(rs[mid], gs[mid], bs[mid])
    }

    private fun colorDistance(a: Int, b: Int): Double {
        val dr = (Color.red(a) - Color.red(b)).toDouble()
        val dg = (Color.green(a) - Color.green(b)).toDouble()
        val db = (Color.blue(a) - Color.blue(b)).toDouble()
        return sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114)
    }

    private fun luminance(color: Int): Double {
        return 0.299 * Color.red(color) + 0.587 * Color.green(color) + 0.114 * Color.blue(color)
    }

    private fun toHex(color: Int): String {
        return String.format("#%02X%02X%02X", Color.red(color), Color.green(color), Color.blue(color))
    }
}
