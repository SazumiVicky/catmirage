package com.sazumi.catmirage

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build

class CatMirageApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        instance = this
        createSazumiNotificationChannel()
    }

    private fun createSazumiNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                SAZUMI_CHANNEL_ID,
                getString(R.string.sazumi_notif_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                setShowBadge(false)
                enableLights(false)
                enableVibration(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    companion object {
        const val SAZUMI_CHANNEL_ID = "sazumi_catmirage_engine"
        lateinit var instance: CatMirageApplication
            private set
    }
}
