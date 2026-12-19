package com.sazumi.catmirage.engine

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import com.sazumi.catmirage.model.MirageNode
import java.util.Locale

object VisualAppFingerprintEngine {

    private val knownSignatures: List<Pair<List<String>, List<String>>> = listOf(
        listOf("id.dana") to listOf("dana", "kirim", "minta", "dana kaget", "saldo dana", "dana goals"),
        listOf("com.bca", "com.bca.mybca.omni.android") to listOf("bca mobile", "m-bca", "mybca", "flazz", "m-transfer"),
        listOf("com.gojek.app", "com.gojek.gopay") to listOf("gopay", "gojek", "gopay tabungan", "bayar pakai gopay"),
        listOf("ovo.id") to listOf("ovo cash", "ovo points", "ovo", "grab"),
        listOf("id.co.bankbkemobile.digitalbank") to listOf("seabank", "transfer gratis", "bunga cair"),
        listOf("id.bmri.livin") to listOf("livin", "mandiri", "sukha", "livin'poin"),
        listOf("id.co.bri.brimo") to listOf("brimo", "bri", "briva", "mutasi"),
        listOf("src.com.bni", "id.bni.wondr") to listOf("wondr", "bni mobile", "tapcash"),
        listOf("com.shopee.id") to listOf("shopeepay", "shopee", "spaylater", "koin shopee"),
        listOf("com.tokopedia.tkpd") to listOf("tokopedia", "gopay coins"),
        listOf("app.phantom") to listOf("phantom", "solana", "collectibles", "swap", "manage token list"),
        listOf("com.revolut.revolut") to listOf("revolut", "revpoints", "vaults", "pockets"),
        listOf("com.binance.dev") to listOf("binance", "est. total value", "funding", "earn"),
        listOf("com.bybit.app") to listOf("bybit", "unified trading", "total equity"),
        listOf("com.okinc.okex.gp") to listOf("okx", "web3", "trading"),
        listOf("io.metamask") to listOf("metamask", "ethereum main network", "import tokens"),
        listOf("com.wallet.crypto.trustapp") to listOf("trust wallet", "manage crypto"),
        listOf("com.whatsapp", "com.whatsapp.w4b") to listOf("whatsapp", "chats", "updates", "communities"),
        listOf("org.telegram.messenger", "org.telegram.messenger.web") to listOf("telegram", "saved messages"),
        listOf("com.instagram.android") to listOf("instagram", "followers", "following", "reels"),
        listOf("com.ss.android.ugc.trill", "com.zhiliaoapp.musically") to listOf("tiktok", "for you", "following")
    )

    fun identifyInstalledPackageFromOcr(context: Context, nodes: List<MirageNode>): String? {
        if (nodes.isEmpty()) return null
        val corpus = nodes.joinToString(" ") { it.originalText.lowercase(Locale.US) }
        val installed = listInstalledLaunchablePackages(context)
        if (installed.isEmpty()) return null

        val installedPkgSet = installed.map { it.second }.toSet()

        var bestPkg: String? = null
        var bestScore = 0

        for ((pkgs, keywords) in knownSignatures) {
            val matchedPkg = pkgs.firstOrNull { installedPkgSet.contains(it) } ?: continue
            var score = 0
            for (kw in keywords) {
                if (corpus.contains(kw)) {
                    score += if (kw.length >= 6) 4 else 2
                }
            }
            if (score > bestScore) {
                bestScore = score
                bestPkg = matchedPkg
            }
        }

        if (bestPkg != null && bestScore >= 2) {
            return bestPkg
        }

        for ((label, pkg) in installed) {
            val clean = label.lowercase(Locale.US).trim()
            if (clean.length < 4) continue
            if (clean in setOf("settings", "camera", "clock", "files", "gallery", "phone", "messages", "contacts")) continue
            val regex = Regex("""\b${Regex.escape(clean)}\b""")
            if (regex.containsMatchIn(corpus)) {
                return pkg
            }
        }

        return null
    }

    private fun listInstalledLaunchablePackages(context: Context): List<Pair<String, String>> {
        return try {
            val pm = context.packageManager
            val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val list = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(intent, 0)
            }
            list.mapNotNull { ri ->
                val pkg = ri.activityInfo?.packageName ?: return@mapNotNull null
                if (pkg == context.packageName) return@mapNotNull null
                val label = ri.loadLabel(pm)?.toString()?.trim().orEmpty()
                label to pkg
            }
        } catch (_: Exception) {
            emptyList()
        }
    }
}
