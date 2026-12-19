package com.sazumi.catmirage.engine

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import com.sazumi.catmirage.model.ExtractedFontAsset
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.charset.StandardCharsets
import java.util.Locale
import java.util.zip.ZipFile

object TargetAppFontInspector {

    private const val MAX_FONT_BYTES = 5 * 1024 * 1024
    private const val MAX_APK_FONTS = 32
    private const val MAX_SYSTEM_FONTS = 12

    data class FontInspectionResult(
        val appName: String,
        val packageName: String,
        val versionName: String,
        val framework: String,
        val fonts: List<ExtractedFontAsset>
    )

    fun inspectAppAndSystemFonts(context: Context, targetPackage: String): FontInspectionResult {
        val pm = context.packageManager
        val collected = ArrayList<ExtractedFontAsset>(40)
        val seenKeys = HashSet<String>()
        var resolvedAppName = fallbackAppName(targetPackage)
        var resolvedVersion = ""
        var framework = "Android System"

        if (targetPackage.isNotBlank() &&
            targetPackage != "android.system" &&
            targetPackage != "com.sazumi.sandbox"
        ) {
            try {
                val appInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    pm.getApplicationInfo(targetPackage, PackageManager.ApplicationInfoFlags.of(0))
                } else {
                    @Suppress("DEPRECATION")
                    pm.getApplicationInfo(targetPackage, 0)
                }
                val pkgInfo = try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        pm.getPackageInfo(targetPackage, PackageManager.PackageInfoFlags.of(0))
                    } else {
                        @Suppress("DEPRECATION")
                        pm.getPackageInfo(targetPackage, 0)
                    }
                } catch (_: Exception) {
                    null
                }
                resolvedVersion = pkgInfo?.versionName ?: ""

                val label = pm.getApplicationLabel(appInfo)?.toString()?.trim()
                if (!label.isNullOrBlank()) {
                    resolvedAppName = label
                }

                val apkPaths = LinkedHashSet<String>(8)
                appInfo.sourceDir?.let { if (it.isNotBlank()) apkPaths.add(it) }
                appInfo.publicSourceDir?.let { if (it.isNotBlank()) apkPaths.add(it) }
                appInfo.splitSourceDirs?.forEach { if (!it.isNullOrBlank()) apkPaths.add(it) }
                appInfo.splitPublicSourceDirs?.forEach { if (!it.isNullOrBlank()) apkPaths.add(it) }

                val fwFlags = FrameworkFlags()
                val pkgTag = (targetPackage.hashCode().toLong() and 0xFFFFFFFFL).toString(16)
                for (apkPath in apkPaths) {
                    extractFontsAndInspectApk(apkPath, pkgTag, collected, seenKeys, fwFlags)
                }
                framework = fwFlags.resolveLabel()
            } catch (_: Exception) {
            }
        }

        extractSystemFontsFromXmlAndDirs(collected, seenKeys)
        return FontInspectionResult(resolvedAppName, targetPackage, resolvedVersion, framework, collected)
    }

    fun listLaunchableAppsJson(context: Context): String {
        val pm = context.packageManager
        val mainIntent = Intent(Intent.ACTION_MAIN).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val activities = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(mainIntent, PackageManager.ResolveInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(mainIntent, 0)
            }
        } catch (_: Exception) {
            emptyList()
        }

        val items = ArrayList<Pair<String, String>>(activities.size)
        val seenPkg = HashSet<String>()
        for (ri in activities) {
            val pkg = ri.activityInfo?.packageName ?: continue
            if (pkg == context.packageName || !seenPkg.add(pkg)) continue
            val label = ri.loadLabel(pm)?.toString()?.trim().orEmpty().ifBlank { pkg }
            items.add(label to pkg)
        }
        items.sortBy { it.first.lowercase(Locale.US) }

        val arr = JSONArray()
        for ((name, pkg) in items) {
            arr.put(
                JSONObject().apply {
                    put("sazumi_app_name", name)
                    put("sazumi_package", pkg)
                }
            )
        }
        return arr.toString()
    }

    private class FrameworkFlags {
        var hasFlutter = false
        var hasReactNative = false
        var hasCompose = false
        var hasWebHybrid = false

        fun resolveLabel(): String = when {
            hasFlutter -> "Flutter"
            hasReactNative -> "React Native"
            hasCompose -> "Jetpack Compose"
            hasWebHybrid -> "Hybrid WebView"
            else -> "Native Android"
        }
    }

    private fun extractFontsAndInspectApk(
        apkPath: String,
        pkgTag: String,
        out: MutableList<ExtractedFontAsset>,
        seenKeys: MutableSet<String>,
        fw: FrameworkFlags
    ) {
        val file = File(apkPath)
        if (!file.exists() || !file.canRead()) return

        try {
            ZipFile(file).use { zip ->
                val entries = zip.entries()
                while (entries.hasMoreElements()) {
                    val entry = entries.nextElement()
                    if (entry.isDirectory) continue
                    val nameLower = entry.name.lowercase(Locale.US)

                    if (nameLower.contains("libflutter.so") || nameLower.contains("flutter_assets/fontmanifest.json")) {
                        fw.hasFlutter = true
                    } else if (nameLower.contains("libreactnative") || nameLower.endsWith("index.android.bundle")) {
                        fw.hasReactNative = true
                    } else if (nameLower.contains("androidx.compose") || nameLower.contains("compose.ui")) {
                        fw.hasCompose = true
                    } else if (nameLower.startsWith("assets/www/") || nameLower.startsWith("assets/public/")) {
                        fw.hasWebHybrid = true
                    }

                    if (out.size >= MAX_APK_FONTS) continue

                    val byExt = nameLower.endsWith(".ttf") || nameLower.endsWith(".otf") || nameLower.endsWith(".woff2") || nameLower.endsWith(".woff")
                    val inFontPath = nameLower.contains("font") && (nameLower.startsWith("res/") || nameLower.startsWith("assets/"))
                    if (!byExt && !inFontPath) continue
                    if (nameLower.endsWith(".xml") || nameLower.endsWith(".json") || nameLower.endsWith(".png")) continue
                    if (isIconOrEmojiFontName(nameLower)) continue
                    if (entry.size > MAX_FONT_BYTES || entry.size in 1..4096) continue

                    val bytes = try {
                        zip.getInputStream(entry).use { it.readBytes() }
                    } catch (_: Exception) {
                        continue
                    }
                    if (bytes.size < 4096 || bytes.size > MAX_FONT_BYTES) continue
                    val meta = parseFontMetadata(bytes, entry.name) ?: continue
                    if (isIconOrEmojiFontName(meta.displayName.lowercase(Locale.US))) continue

                    val dedupKey = "apk:${meta.displayName.lowercase(Locale.US)}:${meta.weight}:${meta.isItalic}"
                    if (!seenKeys.add(dedupKey)) continue

                    out.add(
                        ExtractedFontAsset(
                            id = "sazumi_f_${pkgTag}_${out.size}",
                            displayName = meta.displayName,
                            familyName = meta.familyName,
                            weight = meta.weight,
                            isItalic = meta.isItalic,
                            isVariable = meta.isVariable,
                            source = "apk",
                            extension = meta.extension,
                            bytes = bytes
                        )
                    )
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun extractSystemFontsFromXmlAndDirs(
        out: MutableList<ExtractedFontAsset>,
        seenKeys: MutableSet<String>
    ) {
        val dirs = listOf(File("/product/fonts"), File("/system_ext/fonts"), File("/system/fonts"))
        val xmlOrderedNames = parsePrimarySansSerifFromFontsXml()
        val addedFiles = HashSet<String>()
        var addedSys = 0

        for (fileName in xmlOrderedNames) {
            if (addedSys >= MAX_SYSTEM_FONTS) return
            val low = fileName.lowercase(Locale.US)
            if (low.contains("italic") || low.contains("condensed")) continue
            val resolved = findFontFile(dirs, fileName) ?: continue
            if (!addedFiles.add(resolved.absolutePath)) continue
            if (tryAddSystemFontFile(resolved, out, seenKeys)) {
                addedSys++
            }
        }

        val fallbackTokens = listOf(
            "misans", "samsungone", "secroboto", "oneplussans", "opsans",
            "googlesans", "productsans", "harmonyos", "vivosans", "robotoflex",
            "roboto-regular", "roboto-medium", "roboto-bold", "roboto-light"
        )

        for (dir in dirs) {
            if (addedSys >= MAX_SYSTEM_FONTS) return
            if (!dir.exists() || !dir.isDirectory) continue
            val files = dir.listFiles()?.sortedBy { f ->
                val low = f.name.lowercase(Locale.US)
                val idx = fallbackTokens.indexOfFirst { low.contains(it) }
                if (idx >= 0) idx else 999
            } ?: continue

            for (f in files) {
                if (addedSys >= MAX_SYSTEM_FONTS) return
                val low = f.name.lowercase(Locale.US)
                if (!low.endsWith(".ttf") && !low.endsWith(".otf")) continue
                if (fallbackTokens.none { low.contains(it) }) continue
                if (low.contains("italic") || low.contains("condensed") || low.contains("clock")) continue
                if (!addedFiles.add(f.absolutePath)) continue
                if (tryAddSystemFontFile(f, out, seenKeys)) {
                    addedSys++
                }
            }
        }
    }

    private fun parsePrimarySansSerifFromFontsXml(): List<String> {
        val xmlCandidates = listOf(
            File("/product/etc/fonts_customization.xml"),
            File("/system_ext/etc/fonts_customization.xml"),
            File("/system/etc/fonts.xml")
        )
        val result = ArrayList<String>(14)
        val familyRegex = Regex("""<family[^>]*name="(?:sans-serif|google-sans|miui|misans|sec-roboto|oneplus-sans|roboto)[^"]*"[^>]*>([\s\S]*?)</family>""", RegexOption.IGNORE_CASE)
        val fontRegex = Regex("""<font[^>]*style="normal"[^>]*>([^<]+\.(?:ttf|otf))</font>""", RegexOption.IGNORE_CASE)
        val fontAnyRegex = Regex("""<font[^>]*>([^<]+\.(?:ttf|otf))</font>""", RegexOption.IGNORE_CASE)

        for (xmlFile in xmlCandidates) {
            if (!xmlFile.exists() || !xmlFile.canRead()) continue
            val content = try {
                xmlFile.readText()
            } catch (_: Exception) {
                continue
            }
            for (famMatch in familyRegex.findAll(content)) {
                val block = famMatch.groupValues[1]
                val matches = fontRegex.findAll(block).toList().ifEmpty { fontAnyRegex.findAll(block).toList() }
                for (fm in matches) {
                    val fn = fm.groupValues[1].trim()
                    if (fn.isNotEmpty() && !result.contains(fn)) {
                        result.add(fn)
                    }
                }
            }
        }
        return result
    }

    private fun findFontFile(dirs: List<File>, fileName: String): File? {
        for (dir in dirs) {
            val f = File(dir, fileName)
            if (f.exists() && f.isFile && f.canRead()) return f
        }
        return null
    }

    private fun tryAddSystemFontFile(
        f: File,
        out: MutableList<ExtractedFontAsset>,
        seenKeys: MutableSet<String>
    ): Boolean {
        if (f.length() !in 8192L..MAX_FONT_BYTES.toLong()) return false
        val bytes = try {
            f.readBytes()
        } catch (_: Exception) {
            return false
        }
        val meta = parseFontMetadata(bytes, f.name) ?: return false
        val dedupKey = "sys:${meta.displayName.lowercase(Locale.US)}:${meta.weight}:${meta.isVariable}"
        if (!seenKeys.add(dedupKey)) return false
        out.add(
            ExtractedFontAsset(
                id = "sazumi_f_sys_${out.size}",
                displayName = meta.displayName,
                familyName = meta.familyName,
                weight = meta.weight,
                isItalic = meta.isItalic,
                isVariable = meta.isVariable,
                source = "system",
                extension = meta.extension,
                bytes = bytes
            )
        )
        return true
    }

    private data class SfntMeta(
        val displayName: String,
        val familyName: String,
        val weight: Int,
        val isItalic: Boolean,
        val isVariable: Boolean,
        val extension: String
    )

    private fun parseFontMetadata(bytes: ByteArray, entryName: String): SfntMeta? {
        if (bytes.size < 12) return null
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.BIG_ENDIAN)
        val magic = buf.getInt(0)
        if (magic == 0x774F4632 || magic == 0x774F4646) {
            val cleanFile = entryName.substringAfterLast('/').substringBeforeLast('.')
                .replace('_', ' ').replace('-', ' ').trim()
            val ext = if (magic == 0x774F4632) "woff2" else "woff"
            val low = cleanFile.lowercase(Locale.US)
            return SfntMeta(
                displayName = cleanFile.ifBlank { "WebFont" }.take(42),
                familyName = cleanFile.substringBefore(' ').ifBlank { "WebFont" }.take(32),
                weight = inferWeightFromName(cleanFile),
                isItalic = low.contains("italic"),
                isVariable = low.contains("var") || low.contains("vf"),
                extension = ext
            )
        }
        return parseSfntMetadata(bytes, entryName)
    }

    private fun parseSfntMetadata(bytes: ByteArray, entryName: String): SfntMeta? {
        if (bytes.size < 12) return null
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.BIG_ENDIAN)
        val sfntVersion = buf.getInt(0)
        val isTrueType = sfntVersion == 0x00010000 || sfntVersion == 0x74727565
        val isOpenType = sfntVersion == 0x4F54544F
        if (!isTrueType && !isOpenType) return null

        val numTables = buf.getShort(4).toInt() and 0xFFFF
        if (numTables <= 0 || bytes.size < 12 + numTables * 16) return null

        var nameOffset = -1
        var nameLength = 0
        var os2Offset = -1
        var os2Length = 0
        var hasFvar = false

        for (i in 0 until numTables) {
            val recOff = 12 + i * 16
            val tag = buf.getInt(recOff)
            val tblOffset = buf.getInt(recOff + 8)
            val tblLen = buf.getInt(recOff + 12)
            when (tag) {
                0x6E616D65 -> {
                    nameOffset = tblOffset
                    nameLength = tblLen
                }
                0x4F532F32 -> {
                    os2Offset = tblOffset
                    os2Length = tblLen
                }
                0x66766172 -> {
                    hasFvar = true
                }
            }
        }

        var os2Weight = 0
        var os2Italic = false
        if (os2Offset > 0 && os2Offset + 64 <= bytes.size && os2Length >= 64) {
            val rawW = buf.getShort(os2Offset + 4).toInt() and 0xFFFF
            if (rawW in 100..950) os2Weight = ((rawW + 50) / 100) * 100
            val fsSelection = buf.getShort(os2Offset + 62).toInt() and 0xFFFF
            os2Italic = (fsSelection and 0x01) != 0
        }

        var family1: String? = null
        var family16: String? = null
        var sub2: String? = null
        var sub17: String? = null
        var full4: String? = null

        if (nameOffset > 0 && nameOffset + 6 <= bytes.size && nameLength >= 6) {
            val count = buf.getShort(nameOffset + 2).toInt() and 0xFFFF
            val strStorageOffset = nameOffset + (buf.getShort(nameOffset + 4).toInt() and 0xFFFF)
            for (i in 0 until count) {
                val rOff = nameOffset + 6 + i * 12
                if (rOff + 12 > bytes.size) break
                val platformId = buf.getShort(rOff).toInt() and 0xFFFF
                val nameId = buf.getShort(rOff + 6).toInt() and 0xFFFF
                if (nameId !in setOf(1, 2, 4, 16, 17)) continue
                val strLen = buf.getShort(rOff + 8).toInt() and 0xFFFF
                val strOff = strStorageOffset + (buf.getShort(rOff + 10).toInt() and 0xFFFF)
                if (strLen <= 0 || strOff < 0 || strOff + strLen > bytes.size) continue

                val decoded = when (platformId) {
                    3, 0 -> String(bytes, strOff, strLen, StandardCharsets.UTF_16BE)
                    1 -> String(bytes, strOff, strLen, StandardCharsets.ISO_8859_1)
                    else -> continue
                }.trim().replace(Regex("\\s+"), " ")

                if (decoded.isEmpty()) continue
                when (nameId) {
                    1 -> if (family1 == null || platformId == 3) family1 = decoded
                    2 -> if (sub2 == null || platformId == 3) sub2 = decoded
                    4 -> if (full4 == null || platformId == 3) full4 = decoded
                    16 -> if (family16 == null || platformId == 3) family16 = decoded
                    17 -> if (sub17 == null || platformId == 3) sub17 = decoded
                }
            }
        }

        val cleanFile = entryName.substringAfterLast('/').substringBeforeLast('.')
        val family = (family16 ?: family1 ?: cleanFile).trim()
        val sub = (sub17 ?: sub2 ?: "").trim()
        val display = (full4 ?: if (sub.isNotBlank() && !family.contains(sub, true)) "$family $sub" else family).trim()
        val weight = if (os2Weight in 100..900) os2Weight else inferWeightFromName("$display $cleanFile")
        val italic = os2Italic || "$display $cleanFile".lowercase(Locale.US).contains("italic")

        return SfntMeta(
            displayName = display.take(42),
            familyName = family.take(32),
            weight = weight.coerceIn(300, 800),
            isItalic = italic,
            isVariable = hasFvar,
            extension = if (isOpenType) "otf" else "ttf"
        )
    }

    private fun inferWeightFromName(name: String): Int {
        val low = name.lowercase(Locale.US)
        return when {
            low.contains("black") || low.contains("heavy") || low.contains("extrabold") -> 800
            low.contains("semibold") || low.contains("demibold") || low.contains("demi") -> 600
            low.contains("bold") -> 700
            low.contains("medium") -> 500
            low.contains("light") || low.contains("thin") -> 300
            else -> 400
        }
    }

    private fun isIconOrEmojiFontName(low: String): Boolean {
        val blocked = listOf(
            "icon", "emoji", "material", "phosphor", "fontawesome", "icomoon",
            "feather", "symbol", "glyph", "weather", "dingbat", "awesome"
        )
        return blocked.any { low.contains(it) }
    }

    private fun fallbackAppName(pkg: String): String {
        if (pkg.isBlank() || pkg == "android.system") return "System Screen"
        if (pkg == "com.sazumi.sandbox") return "Sandbox"
        val last = pkg.substringAfterLast('.')
        return last.replaceFirstChar { it.uppercaseChar() }
    }
}
