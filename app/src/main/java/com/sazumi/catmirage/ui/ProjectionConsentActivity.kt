package com.sazumi.catmirage.ui

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionConfig
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.sazumi.catmirage.service.CatMirageProjectionService

class ProjectionConsentActivity : AppCompatActivity() {

    private var freezeAfterArm = false
    private var showPillAfterArm = true

    private val launcher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val svc = Intent(this, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_START_PROJECTION
                putExtra(CatMirageProjectionService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(CatMirageProjectionService.EXTRA_RESULT_DATA, result.data)
                putExtra(CatMirageProjectionService.EXTRA_FREEZE_AFTER_ARM, freezeAfterArm)
                putExtra(CatMirageProjectionService.EXTRA_SHOW_PILL, showPillAfterArm)
            }
            ContextCompat.startForegroundService(this, svc)
        }
        finish()
        EdgeToEdgeHelper.disableTransitions(this)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        EdgeToEdgeHelper.disableTransitions(this)
        freezeAfterArm = intent.getBooleanExtra(
            CatMirageProjectionService.EXTRA_FREEZE_AFTER_ARM,
            false
        )
        showPillAfterArm = intent.getBooleanExtra(
            CatMirageProjectionService.EXTRA_SHOW_PILL,
            true
        )
        val collapseAndFreeze = intent.getBooleanExtra(
            CatMirageProjectionService.EXTRA_COLLAPSE_AND_FREEZE,
            false
        )
        if (collapseAndFreeze) {
            val svc = Intent(this, CatMirageProjectionService::class.java).apply {
                action = CatMirageProjectionService.ACTION_FREEZE_DELAYED
            }
            ContextCompat.startForegroundService(this, svc)
            finish()
            EdgeToEdgeHelper.disableTransitions(this)
            return
        }
        val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val captureIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            mgr.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
        } else {
            mgr.createScreenCaptureIntent()
        }
        launcher.launch(captureIntent)
    }
}
