package com.sazumi.catmirage.engine

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.Rect
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.sazumi.catmirage.model.MirageNode
import com.sazumi.catmirage.model.NodeKind
import com.sazumi.catmirage.model.NodeSource
import com.sazumi.catmirage.model.RawTextNode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.util.Locale
import kotlin.coroutines.resume
import kotlin.math.max
import kotlin.math.min

object DualInspectorFusionEngine {

    private val recognizer by lazy {
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    }

    private val currencyRegex = Regex(
        """(?i)(?:[$€£¥₹₩₿]|Rp\.?|USD|EUR|GBP|IDR|USDT|USDC|BTC|ETH|SOL|BNB)\s*[+-]?\d[\d,.\s]*|[+-]?\d[\d,.\s]*\s*(?:[$€£¥₹₩₿]|USD|EUR|GBP|IDR|USDT|USDC|BTC|ETH|SOL|BNB)"""
    )
    private val percentRegex = Regex("""^[+-]?\s*\d+(?:[.,]\d+)?\s*%$""")
    private val timeRegex = Regex("""^\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?$""")
    private val numberRegex = Regex("""^[+-]?\s*\d[\d,.\s]*$""")

    suspend fun inspect(
        bitmap: Bitmap,
        a11yNodes: List<RawTextNode>,
        targetPackage: String
    ): List<MirageNode> = withContext(Dispatchers.Default) {
        val pass1 = runOcrOnBitmap(bitmap, targetPackage)
        val pass2 = runContrastBoostedOcr(bitmap, targetPackage)
        val mergedOcr = ArrayList<RawTextNode>(pass1.size + pass2.size)
        mergedOcr.addAll(pass1)
        for (extra in pass2) {
            val overlaps = pass1.any {
                intersectionOverUnion(extra, it) >= 0.35f ||
                    containmentRatio(extra, it) >= 0.65f ||
                    containmentRatio(it, extra) >= 0.65f
            }
            if (!overlaps) {
                mergedOcr.add(extra)
            }
        }
        fuseNodes(bitmap, a11yNodes, mergedOcr, targetPackage)
    }

    suspend fun buildQuickA11yNodes(
        bitmap: Bitmap,
        a11yNodes: List<RawTextNode>,
        targetPackage: String
    ): List<MirageNode> = withContext(Dispatchers.Default) {
        val cleaned = filterValidNodes(a11yNodes, bitmap.width, bitmap.height)
        cleaned.mapIndexed { index, raw ->
            val rect = Rect(raw.left, raw.top, raw.right, raw.bottom)
            MirageNode(
                id = "sazumi_node_a11y_$index",
                originalText = raw.text,
                left = rect.left,
                top = rect.top,
                right = rect.right,
                bottom = rect.bottom,
                source = NodeSource.A11Y,
                kind = classifyText(raw.text),
                viewId = raw.viewId,
                packageName = raw.packageName ?: targetPackage,
                style = PixelStyleSampler.sample(bitmap, rect, raw.text)
            )
        }
    }

    suspend fun inspectRegion(
        bitmap: Bitmap,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int,
        targetPackage: String
    ): MirageNode = withContext(Dispatchers.Default) {
        val cl = left.coerceIn(0, bitmap.width - 2)
        val ct = top.coerceIn(0, bitmap.height - 2)
        val cr = right.coerceIn(cl + 2, bitmap.width)
        val cb = bottom.coerceIn(ct + 2, bitmap.height)
        val cropW = cr - cl
        val cropH = cb - ct
        val crop = Bitmap.createBitmap(bitmap, cl, ct, cropW, cropH)
        val upscaled = Bitmap.createScaledBitmap(crop, (cropW * 2).coerceAtMost(1600), (cropH * 2).coerceAtMost(800), true)
        val recognized = try {
            runRawTextRecognition(upscaled)?.text?.trim()?.replace('\n', ' ') ?: ""
        } finally {
            if (upscaled !== crop) upscaled.recycle()
            crop.recycle()
        }
        val rect = Rect(cl, ct, cr, cb)
        val finalText = recognized.ifBlank { "0.00" }
        val style = PixelStyleSampler.sample(bitmap, rect, finalText)
        MirageNode(
            id = "sazumi_node_manual_${System.nanoTime()}",
            originalText = finalText,
            left = cl,
            top = ct,
            right = cr,
            bottom = cb,
            source = if (recognized.isNotBlank()) NodeSource.OCR else NodeSource.MANUAL,
            kind = classifyText(finalText),
            viewId = null,
            packageName = targetPackage,
            style = style
        )
    }

    suspend fun inspectAtPoint(
        bitmap: Bitmap,
        tapX: Int,
        tapY: Int,
        targetPackage: String
    ): MirageNode? = withContext(Dispatchers.Default) {
        val bw = bitmap.width
        val bh = bitmap.height
        val halfW = min(bw / 2, 320)
        val halfH = 74
        val cl = (tapX - halfW).coerceIn(0, (bw - 24).coerceAtLeast(0))
        val ct = (tapY - halfH).coerceIn(0, (bh - 24).coerceAtLeast(0))
        val cr = (tapX + halfW).coerceIn(cl + 24, bw)
        val cb = (tapY + halfH).coerceIn(ct + 24, bh)
        val cropW = cr - cl
        val cropH = cb - ct
        val scale = 2
        val crop = Bitmap.createBitmap(bitmap, cl, ct, cropW, cropH)
        val up = Bitmap.createScaledBitmap(crop, cropW * scale, cropH * scale, true)
        val boosted = buildContrastBitmap(up)
        val candidates = try {
            val raw1 = extractSplitLines(runRawTextRecognition(up), targetPackage)
            val raw2 = extractSplitLines(runRawTextRecognition(boosted), targetPackage)
            raw1 + raw2
        } finally {
            boosted.recycle()
            if (up !== crop) up.recycle()
            crop.recycle()
        }

        val localTapX = (tapX - cl) * scale
        val localTapY = (tapY - ct) * scale
        val hit = candidates
            .filter { n ->
                localTapX in (n.left - 24)..(n.right + 24) &&
                    localTapY in (n.top - 22)..(n.bottom + 22)
            }
            .minByOrNull { n ->
                val cx = (n.left + n.right) * 0.5f
                val cy = (n.top + n.bottom) * 0.5f
                val dx = cx - localTapX
                val dy = cy - localTapY
                dx * dx + dy * dy
            } ?: return@withContext null

        val gx0 = (cl + hit.left / scale).coerceIn(0, bw - 2)
        val gy0 = (ct + hit.top / scale).coerceIn(0, bh - 2)
        val gx1 = (cl + (hit.right + 1) / scale).coerceIn(gx0 + 2, bw)
        val gy1 = (ct + (hit.bottom + 1) / scale).coerceIn(gy0 + 2, bh)
        val rect = Rect(gx0, gy0, gx1, gy1)
        val style = PixelStyleSampler.sample(bitmap, rect, hit.text)

        MirageNode(
            id = "sazumi_node_point_${System.nanoTime()}",
            originalText = hit.text,
            left = gx0,
            top = gy0,
            right = gx1,
            bottom = gy1,
            source = NodeSource.OCR,
            kind = classifyText(hit.text),
            viewId = null,
            packageName = targetPackage,
            style = style
        )
    }

    private suspend fun runContrastBoostedOcr(bitmap: Bitmap, targetPackage: String): List<RawTextNode> {
        val boosted = buildContrastBitmap(bitmap)
        return try {
            extractSplitLines(runRawTextRecognition(boosted), targetPackage)
        } finally {
            boosted.recycle()
        }
    }

    private fun buildContrastBitmap(src: Bitmap): Bitmap {
        val out = Bitmap.createBitmap(src.width, src.height, Bitmap.Config.ARGB_8888)
        val c = Canvas(out)
        val contrast = 1.75f
        val translate = (-0.5f * contrast + 0.5f) * 255f
        val cm = ColorMatrix(
            floatArrayOf(
                contrast, 0f, 0f, 0f, translate,
                0f, contrast, 0f, 0f, translate,
                0f, 0f, contrast, 0f, translate,
                0f, 0f, 0f, 1f, 0f
            )
        )
        val p = Paint().apply {
            colorFilter = ColorMatrixColorFilter(cm)
        }
        c.drawBitmap(src, 0f, 0f, p)
        return out
    }

    private suspend fun runOcrOnBitmap(bitmap: Bitmap, targetPackage: String): List<RawTextNode> {
        return extractSplitLines(runRawTextRecognition(bitmap), targetPackage)
    }

    private fun extractSplitLines(result: Text?, targetPackage: String): List<RawTextNode> {
        if (result == null) return emptyList()
        val nodes = ArrayList<RawTextNode>(96)
        for (block in result.textBlocks) {
            for (line in block.lines) {
                val lineBox = line.boundingBox ?: continue
                val elems = line.elements.filter { it.boundingBox != null && it.text.isNotBlank() }
                    .sortedBy { it.boundingBox!!.left }
                if (elems.size <= 1) {
                    val text = line.text.trim()
                    if (text.isNotEmpty()) {
                        nodes.add(
                            RawTextNode(
                                text = text,
                                left = lineBox.left,
                                top = lineBox.top,
                                right = lineBox.right,
                                bottom = lineBox.bottom,
                                source = NodeSource.OCR,
                                packageName = targetPackage
                            )
                        )
                    }
                    continue
                }

                val lineH = (lineBox.bottom - lineBox.top).coerceAtLeast(10)
                val splitThreshold = max(14, (lineH * 0.50f).toInt())
                var grpText = StringBuilder(elems[0].text.trim())
                var grpL = elems[0].boundingBox!!.left
                var grpT = elems[0].boundingBox!!.top
                var grpR = elems[0].boundingBox!!.right
                var grpB = elems[0].boundingBox!!.bottom
                var prevH = (grpB - grpT).coerceAtLeast(6)
                var prevText = elems[0].text.trim()
                var prevCurrencyPrefix = isShortCurrencyToken(prevText)

                for (i in 1 until elems.size) {
                    val el = elems[i]
                    val eb = el.boundingBox!!
                    val elText = el.text.trim()
                    val curH = (eb.bottom - eb.top).coerceAtLeast(6)
                    val heightRatio = max(prevH, curH).toFloat() / min(prevH, curH).toFloat()
                    val gap = eb.left - grpR
                    val prevWordOnly = prevText.any { it.isLetter() } && prevText.none { it.isDigit() } && !prevCurrencyPrefix
                    val curHasNum = elText.any { it.isDigit() } || isShortCurrencyToken(elText)
                    val prevHasNum = prevText.any { it.isDigit() }
                    val curWordOnly = elText.any { it.isLetter() } && elText.none { it.isDigit() } && !isShortCurrencyToken(elText)
                    val shouldSplit =
                        gap > splitThreshold ||
                            heightRatio > 1.22f ||
                            (prevCurrencyPrefix && elText.any { it.isDigit() } && heightRatio > 1.12f) ||
                            (prevWordOnly && curHasNum) ||
                            (prevHasNum && curWordOnly)
                    if (shouldSplit) {
                        nodes.add(
                            RawTextNode(
                                text = grpText.toString().trim(),
                                left = grpL,
                                top = grpT,
                                right = grpR,
                                bottom = grpB,
                                source = NodeSource.OCR,
                                packageName = targetPackage
                            )
                        )
                        grpText = StringBuilder(elText)
                        grpL = eb.left
                        grpT = eb.top
                        grpR = eb.right
                        grpB = eb.bottom
                    } else {
                        grpText.append(' ').append(elText)
                        if (eb.left < grpL) grpL = eb.left
                        if (eb.top < grpT) grpT = eb.top
                        if (eb.right > grpR) grpR = eb.right
                        if (eb.bottom > grpB) grpB = eb.bottom
                    }
                    prevH = curH
                    prevText = elText
                    prevCurrencyPrefix = isShortCurrencyToken(elText)
                }
                val finalGrp = grpText.toString().trim()
                if (finalGrp.isNotEmpty()) {
                    nodes.add(
                        RawTextNode(
                            text = finalGrp,
                            left = grpL,
                            top = grpT,
                            right = grpR,
                            bottom = grpB,
                            source = NodeSource.OCR,
                            packageName = targetPackage
                        )
                    )
                }
            }
        }
        return nodes
    }

    private suspend fun runRawTextRecognition(bitmap: Bitmap): Text? =
        suspendCancellableCoroutine { cont ->
            val input = InputImage.fromBitmap(bitmap, 0)
            recognizer.process(input)
                .addOnSuccessListener { text ->
                    if (cont.isActive) cont.resume(text)
                }
                .addOnFailureListener {
                    if (cont.isActive) cont.resume(null)
                }
        }

    private fun fuseNodes(
        bitmap: Bitmap,
        rawA11y: List<RawTextNode>,
        rawOcr: List<RawTextNode>,
        targetPackage: String
    ): List<MirageNode> {
        val bw = bitmap.width
        val bh = bitmap.height
        val a11yList = filterValidNodes(rawA11y, bw, bh)
        val ocrList = filterValidNodes(rawOcr, bw, bh)
        val matchedOcr = BooleanArray(ocrList.size)
        val fusedRaw = ArrayList<RawTextNode>(a11yList.size + ocrList.size)

        for (aNode in a11yList) {
            val childOcrIndices = ArrayList<Int>()
            for (i in ocrList.indices) {
                if (matchedOcr[i]) continue
                val oNode = ocrList[i]
                val containment = containmentRatio(oNode, aNode)
                if (containment >= 0.65f) {
                    childOcrIndices.add(i)
                }
            }

            if (childOcrIndices.size >= 2) {
                for (idx in childOcrIndices) {
                    matchedOcr[idx] = true
                    val child = ocrList[idx]
                    fusedRaw.add(
                        child.copy(
                            source = NodeSource.DUAL,
                            viewId = aNode.viewId,
                            className = aNode.className,
                            packageName = aNode.packageName ?: targetPackage
                        )
                    )
                }
                continue
            }

            var bestIdx = -1
            var bestScore = 0f
            for (i in ocrList.indices) {
                if (matchedOcr[i]) continue
                val oNode = ocrList[i]
                val iou = intersectionOverUnion(aNode, oNode)
                val contain = max(containmentRatio(aNode, oNode), containmentRatio(oNode, aNode))
                val score = max(iou, contain * 0.85f)
                if (score > bestScore && score >= 0.35f) {
                    bestScore = score
                    bestIdx = i
                }
            }

            if (bestIdx >= 0) {
                matchedOcr[bestIdx] = true
                val oNode = ocrList[bestIdx]
                val chosenText = if (aNode.text.length >= oNode.text.length && !aNode.text.contains('\n')) {
                    aNode.text
                } else {
                    oNode.text
                }
                fusedRaw.add(
                    RawTextNode(
                        text = chosenText,
                        left = oNode.left,
                        top = oNode.top,
                        right = oNode.right,
                        bottom = oNode.bottom,
                        source = NodeSource.DUAL,
                        viewId = aNode.viewId,
                        className = aNode.className,
                        packageName = aNode.packageName ?: targetPackage
                    )
                )
            } else {
                if (aNode.width <= bw * 0.96f && aNode.height <= bh * 0.25f) {
                    fusedRaw.add(aNode)
                }
            }
        }

        for (i in ocrList.indices) {
            if (!matchedOcr[i]) {
                fusedRaw.add(ocrList[i])
            }
        }

        val deduplicated = deduplicateOverlaps(fusedRaw)
        deduplicated.sortWith(compareBy<RawTextNode> { it.top / 24 }.thenBy { it.left })

        return deduplicated.mapIndexed { idx, raw ->
            val rect = Rect(
                raw.left.coerceIn(0, bw - 1),
                raw.top.coerceIn(0, bh - 1),
                raw.right.coerceIn(1, bw),
                raw.bottom.coerceIn(1, bh)
            )
            MirageNode(
                id = "sazumi_node_${idx}_${raw.source.code}",
                originalText = raw.text,
                left = rect.left,
                top = rect.top,
                right = rect.right,
                bottom = rect.bottom,
                source = raw.source,
                kind = classifyText(raw.text),
                viewId = raw.viewId,
                packageName = raw.packageName ?: targetPackage,
                style = PixelStyleSampler.sample(bitmap, rect, raw.text)
            )
        }
    }

    private fun filterValidNodes(nodes: List<RawTextNode>, bw: Int, bh: Int): List<RawTextNode> {
        return nodes.mapNotNull { n ->
            val l = n.left.coerceIn(0, bw)
            val t = n.top.coerceIn(0, bh)
            val r = n.right.coerceIn(0, bw)
            val b = n.bottom.coerceIn(0, bh)
            val text = n.text.trim()
            if (text.isEmpty() || r - l < 8 || b - t < 8) {
                null
            } else {
                n.copy(text = text, left = l, top = t, right = r, bottom = b)
            }
        }
    }

    private fun deduplicateOverlaps(nodes: List<RawTextNode>): MutableList<RawTextNode> {
        val result = ArrayList<RawTextNode>(nodes.size)
        val sorted = nodes.sortedByDescending { priorityScore(it) }
        for (candidate in sorted) {
            var duplicate = false
            for (kept in result) {
                val iou = intersectionOverUnion(candidate, kept)
                if (iou >= 0.58f) {
                    duplicate = true
                    break
                }
                if (containmentRatio(candidate, kept) >= 0.85f &&
                    normalizeText(kept.text).contains(normalizeText(candidate.text))
                ) {
                    duplicate = true
                    break
                }
            }
            if (!duplicate) {
                result.add(candidate)
            }
        }
        return result
    }

    private fun priorityScore(node: RawTextNode): Int = when (node.source) {
        NodeSource.DUAL -> 300
        NodeSource.OCR -> 200
        NodeSource.A11Y -> 100
        NodeSource.MANUAL -> 400
    }

    private fun normalizeText(text: String): String {
        return text.lowercase(Locale.US).replace(Regex("\\s+"), "")
    }

    private fun intersectionOverUnion(a: RawTextNode, b: RawTextNode): Float {
        val interL = max(a.left, b.left)
        val interT = max(a.top, b.top)
        val interR = min(a.right, b.right)
        val interB = min(a.bottom, b.bottom)
        val interW = (interR - interL).coerceAtLeast(0)
        val interH = (interB - interT).coerceAtLeast(0)
        val interArea = (interW * interH).toFloat()
        if (interArea <= 0f) return 0f
        val unionArea = (a.area + b.area).toFloat() - interArea
        return if (unionArea > 0f) interArea / unionArea else 0f
    }

    private fun containmentRatio(inner: RawTextNode, outer: RawTextNode): Float {
        if (inner.area <= 0) return 0f
        val interL = max(inner.left, outer.left)
        val interT = max(inner.top, outer.top)
        val interR = min(inner.right, outer.right)
        val interB = min(inner.bottom, outer.bottom)
        val interW = (interR - interL).coerceAtLeast(0)
        val interH = (interB - interT).coerceAtLeast(0)
        return (interW * interH).toFloat() / inner.area.toFloat()
    }

    private fun isShortCurrencyToken(token: String): Boolean {
        val t = token.trim().lowercase(Locale.US)
        return t == "rp" || t == "rp." || t == "idr" || t == "usd" || t == "$" || t == "€" || t == "£"
    }

    fun classifyText(text: String): NodeKind {
        val trimmed = text.trim()
        return when {
            currencyRegex.containsMatchIn(trimmed) -> NodeKind.CURRENCY
            percentRegex.matches(trimmed) -> NodeKind.PERCENT
            timeRegex.matches(trimmed) -> NodeKind.TIME
            numberRegex.matches(trimmed) -> NodeKind.NUMBER
            else -> NodeKind.TEXT
        }
    }
}
