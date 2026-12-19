package com.sazumi.catmirage.service

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.sazumi.catmirage.state.MirageSessionStore
import com.sazumi.catmirage.ui.ProjectionConsentActivity

class SazumiFreezeTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        refreshTile()
    }

    override fun onClick() {
        super.onClick()
        val readyToFreeze = MirageSessionStore.isProjectionActive() ||
            (CatMirageAccessibilityService.isConnected() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)

        val trampoline = Intent(this, ProjectionConsentActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TASK or
                    Intent.FLAG_ACTIVITY_NO_ANIMATION
            )
            putExtra(CatMirageProjectionService.EXTRA_FREEZE_AFTER_ARM, true)
            putExtra(CatMirageProjectionService.EXTRA_SHOW_PILL, false)
            putExtra(CatMirageProjectionService.EXTRA_COLLAPSE_AND_FREEZE, readyToFreeze)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val pi = PendingIntent.getActivity(
                this,
                7079,
                trampoline,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            )
            startActivityAndCollapse(pi)
        } else {
            @Suppress("DEPRECATION")
            @SuppressLint("StartActivityAndCollapseDeprecated")
            startActivityAndCollapse(trampoline)
        }
    }

    private fun refreshTile() {
        val tile = qsTile ?: return
        val armed = MirageSessionStore.isProjectionActive() || MirageSessionStore.isServiceArmed()
        tile.state = if (armed) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = if (armed) "Zero Overlay" else "Tap to Freeze"
        }
        tile.updateTile()
    }
}
