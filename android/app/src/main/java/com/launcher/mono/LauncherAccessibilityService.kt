package com.launcher.mono

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent

/**
 * Lightweight Accessibility service enabling system-level launcher shortcuts
 * (notifications shade, recents, quick lock) once the user grants consent in
 * Android Accessibility Settings.
 */
class LauncherAccessibilityService : AccessibilityService() {
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Event hook intentionally minimal for low RAM & fast battery profile.
    }

    override fun onInterrupt() {
        // No-op
    }

    fun openRecents(): Boolean = performGlobalAction(GLOBAL_ACTION_RECENTS)
    fun openNotificationsShade(): Boolean = performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)
    fun lockDevice(): Boolean = performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
}
