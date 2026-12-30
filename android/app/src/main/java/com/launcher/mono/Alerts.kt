package com.launcher.mono

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** SkyDive's own notifications and scheduled-task alarms. */
object Alerts {
    private const val CHANNEL = "skydive_ai"
    private const val STORE = "skydive_alarms"

    fun show(context: Context, key: String, title: String, body: String, conversationId: String) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, "SkyDive AI and tasks", NotificationManager.IMPORTANCE_HIGH)
        )
        val open = Intent(context, MainActivity::class.java)
            .setAction("com.launcher.mono.OPEN.$key")
            .putExtra("conversationId", conversationId)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val notification = Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(
                PendingIntent.getActivity(
                    context, key.hashCode(), open,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            )
            .build()
        // Throws without the notification permission on some versions.
        runCatching { manager.notify(key.hashCode(), notification) }
    }

    private fun pending(context: Context, id: String): PendingIntent = PendingIntent.getBroadcast(
        context, id.hashCode(),
        Intent(context, AlarmReceiver::class.java).setAction("com.launcher.mono.ALARM.$id").putExtra("id", id),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    private fun store(context: Context) = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)

    fun set(context: Context, id: String, at: Long, title: String, body: String) {
        store(context).edit()
            .putString(id, JSONObject().put("at", at).put("title", title).put("body", body).toString())
            .apply()
        context.getSystemService(AlarmManager::class.java)
            ?.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(context, id))
    }

    fun cancel(context: Context, id: String) {
        store(context).edit().remove(id).apply()
        context.getSystemService(AlarmManager::class.java)?.cancel(pending(context, id))
    }

    fun fire(context: Context, id: String) {
        val saved = store(context).getString(id, null) ?: return
        val alarm = JSONObject(saved)
        store(context).edit().remove(id).apply()
        show(context, id, alarm.optString("title"), alarm.optString("body"), "")
    }

    /** Alarms are lost on reboot and app update, so they are set again. */
    fun restore(context: Context) {
        for ((id, value) in store(context).all) {
            val alarm = JSONObject(value as? String ?: continue)
            set(context, id, alarm.optLong("at"), alarm.optString("title"), alarm.optString("body"))
        }
    }
}

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("id")
        if (id != null) {
            Alerts.fire(context, id)
            MainActivity.emit("skydive-alarm")
        } else if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            Alerts.restore(context)
        }
    }
}
