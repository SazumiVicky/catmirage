package com.sazumi.catmirage.engine

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import com.sazumi.catmirage.model.MirageNode
import java.util.Locale

object VisualAppFingerprintEngine {

    private val strictBrandSignatures: List<Pair<List<String>, List<String>>> = listOf(
        listOf("id.dana") to listOf("dana kaget", "saldo dana", "dana goals", "dana protection", "dana cicil"),
        listOf("com.bca", "com.bca.mybca.omni.android") to listOf("bca mobile", "m-bca", "mybca", "klikbca", "flazz"),
        listOf("com.gojek.app", "com.gojek.gopay") to listOf("gopay tabungan", "gopay coins", "gopay pinjam", "gopay later"),
        listOf("ovo.id") to listOf("ovo cash", "ovo points", "ovo nabung"),
        listOf("id.co.bankbkemobile.digitalbank") to listOf("seabank"),
        listOf("id.bmri.livin") to listOf("livin' by mandiri", "livin'poin", "livin' sukha"),
        listOf("id.co.bri.brimo") to listOf("brimo", "briva", "bripoin"),
        listOf("src.com.bni", "id.bni.wondr") to listOf("wondr by bni", "bni mobile banking", "tapcash"),
        listOf("com.shopee.id") to listOf("shopeepay", "spaylater", "koin shopee"),
        listOf("com.tokopedia.tkpd") to listOf("tokopedia", "tokopedia card"),
        listOf("app.phantom") to listOf("phantom", "manage token list"),
        listOf("com.revolut.revolut") to listOf("revolut", "revpoints"),
        listOf("com.binance.dev") to listOf("binance", "binance pay"),
        listOf("com.bybit.app") to listOf("bybit", "bybit card"),
        listOf("com.okinc.okex.gp") to listOf("okx wallet", "okx"),
        listOf("io.metamask") to listOf("metamask"),
        listOf("com.wallet.crypto.trustapp") to listOf("trust wallet"),
        listOf("com.whatsapp", "com.whatsapp.w4b") to listOf("whatsapp"),
        listOf("org.telegram.messenger", "org.telegram.messenger.web") to listOf("telegram", "saved messages"),
        listOf("com.instagram.android") to listOf("instagram"),
        listOf("com.ss.android.ugc.trill", "com.zhiliaoapp.musically") to listOf("tiktok")
    )

    fun identifyInstalledPackageFromOcr(context: Context, nodes: List<MirageNode>): String? {
        if (nodes.isEmpty()) return null
        val corpus = nodes.joinToString(" | ") { it.originalText.lowercase(Locale.US) }
        val installed = listInstalledLaunchablePackages(context)
        if (installed.isEmpty()) return null
        val installedPkgSet = installed.map { it.second }.toSet()

        var bestPkg: String? = null
        var bestHits = 0
        for ((pkgs, brands) in strictBrandSignatures) {
            val matchedPkg = pkgs.firstOrNull { installedPkgSet.contains(it) } ?: continue
            var hits = 0
            for (brand in brands) {
                val regex = Regex("""(?<![a-z0-9])${Regex.escape(brand)}(?![a-z0-9])""")
                if (regex.containsMatchIn(corpus)) {
                    hits++
                }
            }
            if (hits > bestHits) {
                bestHits = hits
                bestPkg = matchedPkg
            }
        }
        return if (bestHits >= 1) bestPkg else null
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
