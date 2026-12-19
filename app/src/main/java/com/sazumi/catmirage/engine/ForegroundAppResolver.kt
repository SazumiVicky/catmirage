package com.sazumi.catmirage.engine

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process

object ForegroundAppResolver {

    fun hasUsageAccess(context: Context): Boolean {
        return try {
            val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                appOps.unsafeCheckOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    context.packageName
                )
            } else {
                @Suppress("DEPRECATION")
                appOps.checkOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    context.packageName
                )
            }
            mode == AppOpsManager.MODE_ALLOWED
        } catch (_: Exception) {
            false
        }
    }

    fun resolveForegroundPackage(context: Context, a11yPackage: String): String {
        val ownPkg = context.packageName
        if (isValidTargetPackage(a11yPackage, ownPkg)) {
            return a11yPackage
        }
        val fromUsage = queryLatestResumedPackage(context, ownPkg)
        if (fromUsage != null) {
            return fromUsage
        }
        return "android.system"
    }

    private fun queryLatestResumedPackage(context: Context, ownPkg: String): String? {
        if (!hasUsageAccess(context)) return null
        return try {
            val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val now = System.currentTimeMillis()
            val events = usm.queryEvents(now - 900_000L, now) ?: return null
            val launcherPkgs = resolveLauncherPackages(context)
            val event = UsageEvents.Event()
            var latestPkg: String? = null
            var latestTime = 0L

            while (events.hasNextEvent()) {
                events.getNextEvent(event)
                val isForegroundEvent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    event.eventType == UsageEvents.Event.ACTIVITY_RESUMED
                } else {
                    @Suppress("DEPRECATION")
                    event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
                }
                if (!isForegroundEvent) continue
                val pkg = event.packageName ?: continue
                if (!isValidTargetPackage(pkg, ownPkg)) continue
                if (launcherPkgs.contains(pkg)) continue
                if (event.timeStamp >= latestTime) {
                    latestTime = event.timeStamp
                    latestPkg = pkg
                }
            }
            latestPkg
        } catch (_: Exception) {
            null
        }
    }

    private fun resolveLauncherPackages(context: Context): Set<String> {
        return try {
            val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
            val list = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.packageManager.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                context.packageManager.queryIntentActivities(intent, 0)
            }
            list.mapNotNull { it.activityInfo?.packageName }.toSet()
        } catch (_: Exception) {
            emptySet()
        }
    }

    private fun isValidTargetPackage(pkg: String, ownPkg: String): Boolean {
        if (pkg.isBlank()) return false
        if (pkg == ownPkg) return false
        if (pkg == "android" || pkg == "android.system" || pkg == "com.android.systemui") return false
        if (pkg.contains("inputmethod") || pkg.contains("keyboard") || pkg.contains("gboard")) return false
        return true
    }
}
