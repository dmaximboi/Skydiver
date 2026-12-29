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
        "media" -> when {
            Build.VERSION.SDK_INT >= 34 -> listOf(
                Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED
            )
            Build.VERSION.SDK_INT >= 33 -> listOf(
                Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO
            )
            else -> listOf(Manifest.permission.READ_EXTERNAL_STORAGE)
        }
        "contacts" -> listOf(Manifest.permission.READ_CONTACTS)
        "microphone" -> listOf(Manifest.permission.RECORD_AUDIO)
        "camera" -> listOf(Manifest.permission.CAMERA)
        "location" -> listOf(Manifest.permission.ACCESS_COARSE_LOCATION)
        else -> emptyList()
    }

    @JavascriptInterface
    fun status(): String {
        val out = JSONObject()
        for (name in listOf("media", "contacts", "microphone", "camera", "location")) {
            out.put(name, permissions(name).any {
                ContextCompat.checkSelfPermission(activity, it) == PackageManager.PERMISSION_GRANTED
            })
        }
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
