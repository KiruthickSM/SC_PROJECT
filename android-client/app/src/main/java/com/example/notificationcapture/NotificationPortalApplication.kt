package com.example.notificationcapture

import android.app.Application
import android.content.Intent
import com.onesignal.OneSignal
import com.onesignal.debug.LogLevel
import com.onesignal.notifications.INotificationClickEvent
import com.onesignal.notifications.INotificationClickListener
import com.onesignal.notifications.INotificationLifecycleListener
import com.onesignal.notifications.INotificationWillDisplayEvent

class NotificationPortalApplication : Application() {
    override fun onCreate() {
        super.onCreate()

        if (BuildConfig.ONESIGNAL_APP_ID.isBlank()) {
            return
        }

        OneSignal.Debug.logLevel = LogLevel.VERBOSE
        OneSignal.initWithContext(this, BuildConfig.ONESIGNAL_APP_ID)
        OneSignal.Notifications.addForegroundLifecycleListener(AppForegroundNotificationListener())
        OneSignal.Notifications.addClickListener(AppClickListener())
    }

    private inner class AppForegroundNotificationListener : INotificationLifecycleListener {
        override fun onWillDisplay(event: INotificationWillDisplayEvent) {
            event.notification.display()
        }
    }

    private inner class AppClickListener : INotificationClickListener {
        override fun onClick(event: INotificationClickEvent) {
            val path = event.notification.additionalData?.optString("path", "/notifications")
                ?: "/notifications"

            val intent = Intent(this@NotificationPortalApplication, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(MainActivity.EXTRA_PATH, path)
            }

            startActivity(intent)
        }
    }
}
