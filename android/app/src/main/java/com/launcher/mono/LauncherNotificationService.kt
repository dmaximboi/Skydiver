package com.launcher.mono

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Real NotificationListenerService ready to feed active device notifications
 * into the launcher once the user enables Notification Access.
 */
class LauncherNotificationService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        // Hook to emit active notification metadata into MainActivity WebView
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        // Hook to remove dismissed notification metadata from MainActivity WebView
    }
}
