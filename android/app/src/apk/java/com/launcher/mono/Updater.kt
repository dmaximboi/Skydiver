package com.launcher.mono

import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Environment
import android.provider.Settings
import android.widget.Toast
import androidx.core.content.ContextCompat

/** Downloads this app's own release APK and hands it to Android's installer, which asks the user. */
class Updater(private val activity: MainActivity) {
    private var downloadId = -1L
    private var receiver: BroadcastReceiver? = null

    private fun toast(message: String) = Toast.makeText(activity, message, Toast.LENGTH_LONG).show()

    fun install() {
        if (!activity.packageManager.canRequestPackageInstalls()) {
            toast("Allow SkyDive to install updates, then tap Update again.")
            activity.startActivity(
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}"))
            )
            return
        }
        val manager = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        if (downloadId != -1L) manager.remove(downloadId)
        register(manager)
        // The address is fixed here so web content can never choose what gets installed.
        val file = if (BuildConfig.FULL_ACCESS) "SkyDive-full.apk" else "SkyDive.apk"
        val request = DownloadManager.Request(Uri.parse("https://github.com/dmaximboi/Skydiver/releases/latest/download/$file"))
            .setTitle("SkyDive update")
            .setMimeType(APK)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, "update-${System.currentTimeMillis()}.apk")
        downloadId = manager.enqueue(request)
        toast("Downloading update...")
    }

    private fun register(manager: DownloadManager) {
        if (receiver != null) return
        receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L) != downloadId) return
                val uri = manager.getUriForDownloadedFile(downloadId)
                if (uri == null) {
                    toast("The update did not download. Check your internet and try again.")
                    return
                }
                runCatching {
                    activity.startActivity(
                        Intent(Intent.ACTION_VIEW).setDataAndType(uri, APK)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                    )
                }.onFailure { toast("Open the downloaded update from your notifications.") }
            }
        }
        ContextCompat.registerReceiver(
            activity, receiver, IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED
        )
    }

    fun release() {
        receiver?.let { activity.unregisterReceiver(it) }
        receiver = null
    }

    private companion object {
        const val APK = "application/vnd.android.package-archive"
    }
}
