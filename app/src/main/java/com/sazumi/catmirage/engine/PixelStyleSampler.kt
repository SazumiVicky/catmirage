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

    fun sample(bitmap: Bitmap, rect: Rect): SampledStyle {
        val bw = bitmap.width
        val bh = bitmap.height
        val l = rect.left.coerceIn(0, bw - 1)
        val t = rect.top.coerceIn(0, bh - 1)
        val r = rect.right.coerceIn(l + 1, bw)
        val b = rect.bottom.coerceIn(t + 1, bh)
        val w = (r - l).coerceAtLeast(1)
        val h = (b - t).coerceAtLeast(1)

        val topPixels = ArrayList<Int>(32)
        val bottomPixels = ArrayList<Int>(32)
        val sidePixels = ArrayList<Int>(32)

        val stepX = max(1, w / 20)
        val topY = (t - 2).coerceIn(0, bh - 1)
        val bottomY = (b + 1).coerceIn(0, bh - 1)
        var x = l
        while (x < r) {
            topPixels.add(bitmap.getPixel(x, topY))
            bottomPixels.add(bitmap.getPixel(x, bottomY))
            x += stepX
        }

        val stepY = max(1, h / 12)
        val leftX = (l - 2).coerceIn(0, bw - 1)
        val rightX = (r + 1).coerceIn(0, bw - 1)
        var y = t
        while (y < b) {
            sidePixels.add(bitmap.getPixel(leftX, y))
            sidePixels.add(bitmap.getPixel(rightX, y))
            y += stepY
        }

        val allBorder = ArrayList<Int>(topPixels.size + bottomPixels.size + sidePixels.size)
        allBorder.addAll(topPixels)
        allBorder.addAll(bottomPixels)
        allBorder.addAll(sidePixels)

        val bgColor = medianColor(allBorder)
        val bgTopColor = medianColor(if (topPixels.isNotEmpty()) topPixels else allBorder)
        val bgBottomColor = medianColor(if (bottomPixels.isNotEmpty()) bottomPixels else allBorder)
        val isGradient = colorDistance(bgTopColor, bgBottomColor) > 14.0

        val scanStepX = max(1, w / 48)
        val scanStepY = max(1, h / 28)

        val inkCandidates = ArrayList<Pair<Double, Int>>(128)
        var minInkX = r
        var maxInkX = l
        var minInkY = b
        var maxInkY = t
        var sampledCount = 0
        var inkCount = 0

        var sy = t
        while (sy < b) {
            var sx = l
            while (sx < r) {
                val px = bitmap.getPixel(sx, sy)
                sampledCount++
                val dist = colorDistance(px, bgColor)
                if (dist > 36.0) {
                    inkCount++
                    inkCandidates.add(dist to px)
                    if (sx < minInkX) minInkX = sx
                    if (sx > maxInkX) maxInkX = sx
                    if (sy < minInkY) minInkY = sy
                    if (sy > maxInkY) maxInkY = sy
                }
                sx += scanStepX
            }
            sy += scanStepY
        }

        val fgColor = if (inkCandidates.isNotEmpty()) {
            inkCandidates.sortByDescending { it.first }
            val topSlice = max(1, (inkCandidates.size * 0.35).roundToInt())
            medianColor(inkCandidates.take(topSlice).map { it.second })
        } else {
            val luma = luminance(bgColor)
            if (luma > 132.0) Color.rgb(18, 18, 22) else Color.rgb(245, 245, 248)
        }

        val inkHeight = if (maxInkY >= minInkY) (maxInkY - minInkY + scanStepY) else (h * 0.72f).roundToInt()
        val rawFontPx = (inkHeight / 0.74f).coerceIn(10f, h * 1.15f)
        val inkDensity = if (sampledCount > 0) inkCount.toFloat() / sampledCount.toFloat() else 0.18f

        val estimatedWeight = when {
            inkDensity >= 0.31f -> 700
            inkDensity >= 0.22f -> 500
            inkDensity >= 0.12f -> 400
            else -> 300
        }

        val leftPad = if (maxInkX >= minInkX) (minInkX - l) else 0
        val rightPad = if (maxInkX >= minInkX) (r - maxInkX) else 0
        val align = when {
            leftPad > w * 0.18f && rightPad < w * 0.14f -> "right"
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
            isGradientBg = isGradient
        )
    }

    fun samplePointHex(bitmap: Bitmap, x: Int, y: Int): String {
        val cx = x.coerceIn(0, bitmap.width - 1)
        val cy = y.coerceIn(0, bitmap.height - 1)
        return toHex(bitmap.getPixel(cx, cy))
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
