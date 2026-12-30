package com.launcher.mono

import android.Manifest
import android.app.NotificationManager
import android.content.ContentUris
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.CalendarContract
import android.provider.OpenableColumns
import android.util.Base64
import android.webkit.JavascriptInterface
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.TimeZone
import kotlin.concurrent.thread

/** Notifications, alarms, calendar, email drafts and things shared into SkyDive. */
class NativeSystem(
    private val activity: MainActivity,
    private val validToken: (String) -> Boolean,
    private val changed: () -> Unit
) {
    private val notificationPermission =
        activity.registerForActivityResult(ActivityResultContracts.RequestPermission()) { changed() }
    private val calendarPermission =
        activity.registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { changed() }

    @Volatile private var shared = ""
    @Volatile private var openId = ""

    private fun granted(permission: String) =
        ContextCompat.checkSelfPermission(activity, permission) == PackageManager.PERMISSION_GRANTED

    @JavascriptInterface
    fun canNotify(): Boolean =
        activity.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() == true

    @JavascriptInterface
    fun requestNotifications(token: String) {
        if (!validToken(token) || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        activity.runOnUiThread { notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS) }
    }

    @JavascriptInterface
    fun notify(token: String, title: String, body: String, conversationId: String) {
        if (!validToken(token)) return
        Alerts.show(activity, conversationId.ifEmpty { title }, title, body, conversationId)
    }

    @JavascriptInterface
    fun setAlarm(token: String, id: String, at: Double, title: String, body: String) {
        if (validToken(token)) Alerts.set(activity, id, at.toLong(), title, body)
    }

    @JavascriptInterface
    fun cancelAlarm(token: String, id: String) {
        if (validToken(token)) Alerts.cancel(activity, id)
    }

    @JavascriptInterface
    fun hasCalendar(): Boolean =
        granted(Manifest.permission.READ_CALENDAR) && granted(Manifest.permission.WRITE_CALENDAR)

    @JavascriptInterface
    fun requestCalendar(token: String) {
        if (!validToken(token)) return
        activity.runOnUiThread {
            calendarPermission.launch(arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR))
        }
    }

    @JavascriptInterface
    fun listEvents(token: String, from: Double, to: Double): String {
        if (!validToken(token) || !hasCalendar()) return "[]"
        val uri = CalendarContract.Instances.CONTENT_URI.buildUpon().also {
            ContentUris.appendId(it, from.toLong())
            ContentUris.appendId(it, to.toLong())
        }.build()
        val events = JSONArray()
        runCatching {
            activity.contentResolver.query(
                uri,
                arrayOf(
                    CalendarContract.Instances.TITLE,
                    CalendarContract.Instances.BEGIN,
                    CalendarContract.Instances.END,
                    CalendarContract.Instances.EVENT_LOCATION
                ),
                null, null, CalendarContract.Instances.BEGIN + " ASC"
            )?.use { c ->
                while (c.moveToNext() && events.length() < 100) {
                    events.put(
                        JSONObject()
                            .put("title", c.getString(0).orEmpty())
                            .put("start", c.getLong(1))
                            .put("end", c.getLong(2))
                            .put("location", c.getString(3).orEmpty())
                    )
                }
            }
        }
        return events.toString()
    }

    private fun writableCalendar(): Long? = activity.contentResolver.query(
        CalendarContract.Calendars.CONTENT_URI,
        arrayOf(CalendarContract.Calendars._ID),
        "${CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL} >= ${CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR}",
        null,
        "${CalendarContract.Calendars.IS_PRIMARY} DESC, ${CalendarContract.Calendars.VISIBLE} DESC"
    )?.use { if (it.moveToFirst()) it.getLong(0) else null }

    @JavascriptInterface
    fun createEvent(token: String, title: String, start: Double, end: Double, notes: String, location: String): Boolean {
        if (!validToken(token) || !hasCalendar()) return false
        return runCatching {
            val calendar = writableCalendar() ?: return false
            val values = ContentValues().apply {
                put(CalendarContract.Events.CALENDAR_ID, calendar)
                put(CalendarContract.Events.TITLE, title)
                put(CalendarContract.Events.DTSTART, start.toLong())
                put(CalendarContract.Events.DTEND, end.toLong())
                put(CalendarContract.Events.DESCRIPTION, notes)
                put(CalendarContract.Events.EVENT_LOCATION, location)
                put(CalendarContract.Events.EVENT_TIMEZONE, TimeZone.getDefault().id)
            }
            activity.contentResolver.insert(CalendarContract.Events.CONTENT_URI, values) != null
        }.getOrDefault(false)
    }

    /** Opens a filled-in draft. The user reads it and presses send. */
    @JavascriptInterface
    fun emailDraft(token: String, to: String, subject: String, body: String): Boolean {
        if (!validToken(token)) return false
        return runCatching {
            val uri = Uri.parse("mailto:${Uri.encode(to, "@,")}?subject=${Uri.encode(subject)}&body=${Uri.encode(body)}")
            val intent = Intent(Intent.ACTION_SENDTO, uri)
                .putExtra(Intent.EXTRA_SUBJECT, subject)
                .putExtra(Intent.EXTRA_TEXT, body)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(intent)
            true
        }.getOrDefault(false)
    }

    @JavascriptInterface
    fun takeShared(token: String): String {
        if (!validToken(token)) return ""
        return shared.also { shared = "" }
    }

    @JavascriptInterface
    fun takeOpenConversation(token: String): String {
        if (!validToken(token)) return ""
        return openId.also { openId = "" }
    }

    /** Picks up a notification tap, a share or selected text from the launching intent. */
    fun receive(intent: Intent) {
        intent.getStringExtra("conversationId")?.takeIf { it.isNotEmpty() }?.let {
            openId = it
            intent.removeExtra("conversationId")
            MainActivity.emit("skydive-intent")
            return
        }
        val action = intent.action
        if (action != Intent.ACTION_SEND && action != Intent.ACTION_SEND_MULTIPLE && action != Intent.ACTION_PROCESS_TEXT) return
        // Reopening from recents replays the old intent.
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        val text = listOfNotNull(
            intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString(),
            intent.getStringExtra(Intent.EXTRA_SUBJECT),
            intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
        ).distinct().joinToString("\n")
        @Suppress("DEPRECATION")
        val uris: List<Uri> = if (action == Intent.ACTION_SEND_MULTIPLE) {
            intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty()
        } else {
            listOfNotNull(intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM))
        }
        intent.action = Intent.ACTION_MAIN
        thread {
            val files = JSONArray()
            for (uri in uris.take(5)) readShared(uri)?.let { files.put(it) }
            if (text.isEmpty() && files.length() == 0) return@thread
            shared = JSONObject().put("text", text).put("files", files).toString()
            MainActivity.emit("skydive-intent")
        }
    }

    private fun readShared(uri: Uri): JSONObject? {
        return runCatching {
        // Only content from other apps; a file path could point into SkyDive's own private storage.
        if (uri.scheme != "content" || uri.authority.orEmpty().startsWith(activity.packageName)) return null
        val resolver = activity.contentResolver
        val name = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) else null }
            ?: uri.lastPathSegment ?: "shared"
        val out = ByteArrayOutputStream()
        resolver.openInputStream(uri)?.use { input ->
            val buffer = ByteArray(16_384)
            while (true) {
                val n = input.read(buffer)
                if (n < 0) break
                out.write(buffer, 0, n)
                if (out.size() > 8_000_000) return null
            }
        } ?: return null
        JSONObject()
            .put("name", name)
            .put("type", resolver.getType(uri) ?: "application/octet-stream")
            .put("base64", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP))
        }.getOrNull()
    }
}
