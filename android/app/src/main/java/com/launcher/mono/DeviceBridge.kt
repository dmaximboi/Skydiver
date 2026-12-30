package com.launcher.mono

import android.Manifest
import android.content.ContentUris
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.Settings
import android.util.Size
import android.webkit.JavascriptInterface
import android.webkit.WebResourceResponse
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream

/** Real Android permissions and the phone's own photos, videos and audio. */
class DeviceBridge(
    private val activity: MainActivity,
    private val validToken: (String) -> Boolean,
    private val changed: () -> Unit
) {
    private val launcher =
        activity.registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { changed() }

    private val media = mapOf(
        "photos" to MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
        "videos" to MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
        "audio" to MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
    )

    private fun permissions(name: String): List<String> = when (name) {
        // The Play build shows pictures through the system picker instead.
        "photos" -> when {
            BuildConfig.PLAY -> emptyList()
            Build.VERSION.SDK_INT >= 34 -> listOf(
                Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED
            )
            Build.VERSION.SDK_INT >= 33 -> listOf(
                Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO
            )
            else -> listOf(Manifest.permission.READ_EXTERNAL_STORAGE)
        }
        "music" ->
            if (Build.VERSION.SDK_INT >= 33) listOf(Manifest.permission.READ_MEDIA_AUDIO)
            else listOf(Manifest.permission.READ_EXTERNAL_STORAGE)
        "messages" -> listOf(Manifest.permission.READ_SMS)
        "calls" -> listOf(Manifest.permission.READ_CALL_LOG)
        "contacts" -> listOf(Manifest.permission.READ_CONTACTS)
        "microphone" -> listOf(Manifest.permission.RECORD_AUDIO)
        "camera" -> listOf(Manifest.permission.CAMERA)
        "location" -> listOf(Manifest.permission.ACCESS_COARSE_LOCATION)
        else -> emptyList()
    }

    @JavascriptInterface
    fun status(): String {
        val out = JSONObject()
        for (name in listOf("photos", "music", "messages", "calls", "contacts", "microphone", "camera", "location")) {
            out.put(name, permissions(name).any {
                ContextCompat.checkSelfPermission(activity, it) == PackageManager.PERMISSION_GRANTED
            })
        }
        out.put("media", out.getBoolean("photos") || out.getBoolean("music"))
        return out.toString()
    }

    @JavascriptInterface
    fun request(token: String, name: String) {
        val wanted = permissions(name)
        if (!validToken(token) || wanted.isEmpty()) return
        activity.runOnUiThread { launcher.launch(wanted.toTypedArray()) }
    }

    /** For permissions Android will no longer prompt for. */
    @JavascriptInterface
    fun appSettings(token: String) {
        if (!validToken(token)) return
        activity.runOnUiThread {
            activity.startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${activity.packageName}"))
            )
        }
    }

    /** Text messages or call history matching the query. Empty unless the full app has permission. */
    @JavascriptInterface
    fun searchRecords(token: String, kind: String, query: String, limit: Int): String {
        val out = JSONArray()
        val needed = permissions(kind).firstOrNull()
        if (!validToken(token) || (kind != "messages" && kind != "calls") || needed == null ||
            ContextCompat.checkSelfPermission(activity, needed) != PackageManager.PERMISSION_GRANTED
        ) return out.toString()
        val sms = kind == "messages"
        val uri = if (sms) Uri.parse("content://sms") else android.provider.CallLog.Calls.CONTENT_URI
        val columns = if (sms) arrayOf("address", "body", "date")
        else arrayOf(android.provider.CallLog.Calls.NUMBER, android.provider.CallLog.Calls.CACHED_NAME, "date")
        val where = if (sms) "body LIKE ? OR address LIKE ?" else "name LIKE ? OR number LIKE ?"
        val like = "%$query%"
        runCatching {
            activity.contentResolver.query(uri, columns, where, arrayOf(like, like), "date DESC")?.use { cursor ->
                var count = 0
                while (cursor.moveToNext() && count++ < limit.coerceIn(1, 20)) {
                    val row = JSONObject().put("phone", cursor.getString(0) ?: "").put("date", cursor.getLong(2))
                    if (sms) row.put("body", (cursor.getString(1) ?: "").take(160))
                    else row.put("name", cursor.getString(1) ?: "")
                    out.put(row)
                }
            }
        }
        return out.toString()
    }

    /** The phone's own camera app, for video, night mode and everything else. */
    @JavascriptInterface
    fun openCamera(token: String) {
        if (!validToken(token)) return
        runCatching {
            activity.startActivity(
                Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
    }

    /** Newest first, names and sizes only. Android returns nothing without permission. */
    @JavascriptInterface
    fun listMedia(token: String): String {
        if (!validToken(token)) return "[]"
        val out = JSONArray()
        for ((kind, uri) in media) {
            runCatching {
                val columns = arrayOf(
                    MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME,
                    MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.DATE_MODIFIED,
                    MediaStore.MediaColumns.MIME_TYPE
                )
                activity.contentResolver.query(
                    uri, columns, null, null, "${MediaStore.MediaColumns.DATE_MODIFIED} DESC"
                )?.use { cursor ->
                    var count = 0
                    while (cursor.moveToNext() && count++ < 500) {
                        out.put(
                            JSONObject().put("kind", kind).put("id", cursor.getString(0))
                                .put("name", cursor.getString(1) ?: "Untitled").put("size", cursor.getLong(2))
                                .put("date", cursor.getLong(3) * 1000).put("mime", cursor.getString(4) ?: "")
                        )
                    }
                }
            }
        }
        return out.toString()
    }

    @JavascriptInterface
    fun openMedia(token: String, kind: String, id: String, mime: String) {
        val base = media[kind] ?: return
        val number = id.toLongOrNull() ?: return
        if (!validToken(token)) return
        runCatching {
            activity.startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(ContentUris.withAppendedId(base, number), mime)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            )
        }
    }

    private fun png(bitmap: android.graphics.Bitmap, format: android.graphics.Bitmap.CompressFormat, type: String): WebResourceResponse {
        val bytes = ByteArrayOutputStream()
        bitmap.compress(format, 85, bytes)
        return WebResourceResponse(type, null, ByteArrayInputStream(bytes.toByteArray()))
    }

    private fun appIcon(packageName: String): WebResourceResponse? = runCatching {
        val drawable = activity.packageManager.getApplicationIcon(packageName)
        val bitmap = android.graphics.Bitmap.createBitmap(144, 144, android.graphics.Bitmap.Config.ARGB_8888)
        drawable.setBounds(0, 0, 144, 144)
        drawable.draw(android.graphics.Canvas(bitmap))
        png(bitmap, android.graphics.Bitmap.CompressFormat.PNG, "image/png")
    }.getOrNull()

    /** Serves /device/photos/<id> thumbnails and /device/icon/<package> to the app's own pages. */
    fun thumbnail(path: String): WebResourceResponse? {
        val parts = path.trim('/').split('/')
        if (parts.size != 3) return null
        if (parts[1] == "icon") return appIcon(parts[2])
        val base = media[parts[1]] ?: return null
        return runCatching {
            val id = parts[2].toLong()
            val bitmap = if (Build.VERSION.SDK_INT >= 29) {
                activity.contentResolver.loadThumbnail(ContentUris.withAppendedId(base, id), Size(512, 512), null)
            } else {
                @Suppress("DEPRECATION")
                MediaStore.Images.Thumbnails.getThumbnail(
                    activity.contentResolver, id, MediaStore.Images.Thumbnails.MINI_KIND, null
                )!!
            }
            png(bitmap, android.graphics.Bitmap.CompressFormat.JPEG, "image/jpeg")
        }.getOrNull()
    }
}
