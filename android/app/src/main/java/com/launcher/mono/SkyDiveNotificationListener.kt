package com.launcher.mono

import android.content.Context
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

class SkyDiveNotificationListener : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val extras = sbn.notification.extras ?: return
        val title = extras.getCharSequence("android.title")?.toString()?.trim().orEmpty()
        val body = extras.getCharSequence("android.text")?.toString()?.trim().orEmpty()
        if (title.isBlank() && body.isBlank()) return
        val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val current = runCatching { JSONArray(prefs.getString(KEY, "[]") ?: "[]") }.getOrElse { JSONArray() }
        val item = JSONObject().apply {
            put("id", sbn.key)
            put("packageName", sbn.packageName)
            put("app", runCatching { packageManager.getApplicationLabel(packageManager.getApplicationInfo(sbn.packageName, 0)).toString() }.getOrDefault(sbn.packageName))
            put("title", title)
            put("body", body)
            put("time", sbn.postTime)
            put("unread", true)
        }
        val next = JSONArray().put(item)
        for (i in 0 until current.length()) {
            val old = current.optJSONObject(i) ?: continue
            if (old.optString("id") != sbn.key && next.length() < 49) next.put(old)
        }
        prefs.edit().putString(KEY, next.toString()).apply()
    }

    companion object {
        private const val PREFS = "skydive_notification_listener"
        private const val KEY = "notifications"
        fun hasAccess(context: Context): Boolean {
            val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: return false
            return enabled.split(":").any { it.startsWith(context.packageName + "/") && it.contains("SkyDiveNotificationListener") }
        }
        fun readStored(context: Context): String =
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]") ?: "[]"

        fun clearStored(context: Context) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY).apply()
        }

        fun dismissStored(context: Context, id: String) {
            val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val current = runCatching { JSONArray(prefs.getString(KEY, "[]") ?: "[]") }.getOrElse { JSONArray() }
            val next = JSONArray()
            for (i in 0 until current.length()) {
                val item = current.optJSONObject(i) ?: continue
                if (item.optString("id") != id) next.put(item)
            }
            prefs.edit().putString(KEY, next.toString()).apply()
        }
    }
}