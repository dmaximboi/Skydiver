package com.launcher.mono

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.BatteryManager
import android.os.Bundle
import android.os.Environment
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.MediaStore
import android.provider.ContactsContract
import android.provider.Settings
import android.text.InputType
import android.util.Base64
import android.webkit.GeolocationPermissions
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.PermissionRequest
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import kotlin.concurrent.thread

/**
 * Lightweight, fast native Android launcher host for the monochrome AI launcher.
 * Exposes `window.NativeLauncher` so the UI launches real installed APKs, reads
 * Google apps dynamically, opens native dialer/SMS/intents, and navigates to
 * the Default Home setting.
 */
class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView

    private val keyStore by lazy { AIKeyStore(this) }
    @Volatile private var bridgeToken: String? = null

    private val voice = VoiceBridge(this, { it.isNotEmpty() && it == bridgeToken }) { event, id, data ->
        if (id.matches(Regex("[A-Za-z0-9_]+"))) {
            val encoded = Base64.encodeToString(data.toByteArray(), Base64.NO_WRAP)
            runOnUiThread {
                webView.evaluateJavascript("window.__skydiveVoice && window.__skydiveVoice('$event','$id','$encoded')", null)
            }
        }
    }

    private val updater by lazy { Updater(this) }

    private val device = DeviceBridge(this, { it.isNotEmpty() && it == bridgeToken }) { notifyPermissions() }

    private fun notifyPermissions() {
        if (::webView.isInitialized) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('skydive-permissions'))", null)
        }
    }

    private val web = NativeWeb({ it.isNotEmpty() && it == bridgeToken }) { id, status, type, data ->
        val safeType = type.replace(Regex("[^A-Za-z0-9/+.;= _-]"), "")
        runOnUiThread {
            webView.evaluateJavascript("window.__skydiveWeb && window.__skydiveWeb('$id', $status, '$safeType', '$data')", null)
        }
    }

    private val system = NativeSystem(this, { it.isNotEmpty() && it == bridgeToken }) { notifyPermissions() }

    companion object {
        private var current: java.lang.ref.WeakReference<MainActivity>? = null

        /** Tells the running launcher page that something happened. [event] is always a constant. */
        fun emit(event: String) {
            val activity = current?.get() ?: return
            activity.runOnUiThread {
                if (activity::webView.isInitialized) {
                    activity.webView.evaluateJavascript("window.dispatchEvent(new Event('$event'))", null)
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.hasCategory(Intent.CATEGORY_HOME)) emit("skydive-home")
        system.receive(intent)
    }

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val filePicker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val data = result.data
        val clip = data?.clipData
        val uris = if (clip != null) {
            Array(clip.itemCount) { clip.getItemAt(it).uri }
        } else {
            WebChromeClient.FileChooserParams.parseResult(result.resultCode, data)
        }
        fileCallback?.onReceiveValue(uris)
        fileCallback = null
    }

    private var pendingWebPermission: PermissionRequest? = null
    private val webMediaPermission = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { results ->
        val request = pendingWebPermission
        pendingWebPermission = null
        if (request != null) {
            val grantedResources = request.resources.filter { resource ->
                when (resource) {
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE -> results[Manifest.permission.RECORD_AUDIO] == true
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE -> results[Manifest.permission.CAMERA] == true
                    else -> false
                }
            }.toTypedArray()
            if (grantedResources.isNotEmpty()) request.grant(grantedResources) else request.deny()
        }
    }

    private val contactsPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('skydive-contacts-changed'))", null)
        }
    }

    private var geoOrigin: String? = null
    private var geoCallback: GeolocationPermissions.Callback? = null
    private val locationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        geoCallback?.invoke(geoOrigin, granted, false)
        geoCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                cacheMode = WebSettings.LOAD_DEFAULT
                mediaPlaybackRequiresUserGesture = false
            }
            addJavascriptInterface(NativeBridge(), "NativeLauncher")
            addJavascriptInterface(voice, "NativeVoice")
            addJavascriptInterface(device, "NativeDevice")
            addJavascriptInterface(web, "NativeWeb")
            addJavascriptInterface(system, "NativeSystem")
            webViewClient = object : WebViewClient() {
                override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                    bridgeToken = null
                }

                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val uri = request.url
                    if (uri.host == "appassets.androidplatform.net") {
                        if (uri.path?.startsWith("/device/") == true) return device.thumbnail(uri.path!!)
                        val mappedPath = if (uri.path.isNullOrEmpty() || uri.path == "/") {
                            "/www/index.html"
                        } else {
                            "/www${uri.path}"
                        }
                        val mappedUri = uri.buildUpon().path(mappedPath).build()
                        return assetLoader.shouldInterceptRequest(mappedUri)
                            ?: assetLoader.shouldInterceptRequest(
                                uri.buildUpon().path("/www/index.html").build()
                            )
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    return if (uri.host == "appassets.androidplatform.net") {
                        false
                    } else if (uri.scheme == "http" || uri.scheme == "https") {
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                        true
                    } else {
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                        true
                    }
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread {
                        val requested = request.resources.mapNotNull { resource ->
                            when (resource) {
                                PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO
                                PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA
                                else -> null
                            }
                        }.distinct()
                        if (requested.isEmpty()) {
                            request.deny()
                            return@runOnUiThread
                        }
                        val missing = requested.filter { permission ->
                            ContextCompat.checkSelfPermission(this@MainActivity, permission) != PackageManager.PERMISSION_GRANTED
                        }
                        if (missing.isEmpty()) {
                            request.grant(request.resources.filter { it == PermissionRequest.RESOURCE_AUDIO_CAPTURE || it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }.toTypedArray())
                        } else {
                            pendingWebPermission?.deny()
                            pendingWebPermission = request
                            webMediaPermission.launch(missing.toTypedArray())
                        }
                    }
                }

                override fun onPermissionRequestCanceled(request: PermissionRequest) {
                    if (pendingWebPermission == request) pendingWebPermission = null
                }

                override fun onShowFileChooser(
                    view: WebView?,
                    callback: ValueCallback<Array<Uri>>,
                    params: FileChooserParams
                ): Boolean {
                    fileCallback?.onReceiveValue(null)
                    fileCallback = callback
                    val intent = params.createIntent()
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                    return runCatching { filePicker.launch(intent) }.isSuccess.also { opened ->
                        if (!opened) fileCallback = null
                    }
                }

                override fun onGeolocationPermissionsShowPrompt(
                    origin: String,
                    callback: GeolocationPermissions.Callback
                ) {
                    val permission = Manifest.permission.ACCESS_COARSE_LOCATION
                    if (ContextCompat.checkSelfPermission(this@MainActivity, permission) == PackageManager.PERMISSION_GRANTED) {
                        callback.invoke(origin, true, false)
                    } else {
                        geoOrigin = origin
                        geoCallback = callback
                        locationPermission.launch(permission)
                    }
                }
            }
            loadUrl("https://appassets.androidplatform.net/")
        }

        setContentView(webView)
        current = java.lang.ref.WeakReference(this)
        system.receive(intent)

        // Newer Android draws apps under the system bars; keep the launcher clear of them and the keyboard.
        val frame = findViewById<android.view.View>(android.R.id.content)
        frame.setBackgroundColor(android.graphics.Color.BLACK)
        ViewCompat.setOnApplyWindowInsetsListener(frame) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
    }

    override fun onResume() {
        super.onResume()
        notifyPermissions()
    }

    override fun onDestroy() {
        voice.release()
        updater.release()
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            webView.evaluateJavascript("window.dispatchEvent(new Event('skydive-back'))", null)
        }
        // Home launchers stay on home instead of finishing.
    }

    inner class NativeBridge {
        @JavascriptInterface
        fun isNative(): Boolean = true

        @JavascriptInterface
        fun launchPackage(packageName: String): Boolean {
            return runCatching {
                val intent = packageManager.getLaunchIntentForPackage(packageName) ?: return false
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(intent)
                true
            }.getOrDefault(false)
        }

        @JavascriptInterface
        fun openIntent(uriString: String): Boolean {
            return runCatching {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString))
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(intent)
                true
            }.getOrDefault(false)
        }

        @JavascriptInterface
        fun listInstalledApps(): String {
            val pm = packageManager
            val mainIntent = Intent(Intent.ACTION_MAIN, null).apply {
                addCategory(Intent.CATEGORY_LAUNCHER)
            }
            val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(mainIntent, PackageManager.ResolveInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(mainIntent, 0)
            }
            val arr = JSONArray()
            for (info in resolved.sortedBy { it.loadLabel(pm).toString().lowercase() }) {
                val pkg = info.activityInfo.packageName
                if (pkg == packageName) continue
                arr.put(
                    JSONObject().apply {
                        put("packageName", pkg)
                        put("label", info.loadLabel(pm).toString())
                    }
                )
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun listGoogleApps(): String {
            val googlePackages = listOf(
                "com.google.android.gm",
                "com.google.android.calendar",
                "com.google.android.apps.maps",
                "com.android.vending",
                "com.android.chrome",
                "com.google.android.youtube",
                "com.google.android.apps.docs",
                "com.google.android.apps.docs.editors.docs",
                "com.google.android.apps.docs.editors.sheets",
                "com.google.android.apps.photos",
                "com.google.android.apps.tachyon",
                "com.google.android.keep",
                "com.google.android.apps.translate",
                "com.google.android.apps.magazines"
            )
            val pm = packageManager
            val arr = JSONArray()
            for (pkg in googlePackages) {
                val appInfo = runCatching { pm.getApplicationInfo(pkg, 0) }.getOrNull() ?: continue
                arr.put(
                    JSONObject().apply {
                        put("packageName", pkg)
                        put("label", pm.getApplicationLabel(appInfo).toString())
                    }
                )
            }
            return arr.toString()
        }

        /** Hands the session token to the first caller per page load (the app itself). */
        @JavascriptInterface
        @Synchronized
        fun claimToken(): String {
            if (bridgeToken != null) return ""
            return UUID.randomUUID().toString().also { bridgeToken = it }
        }

        @JavascriptInterface
        fun hasAIKey(provider: String): Boolean = keyStore.has(provider)

        /** The key is typed into a native dialog, so web content never sees it. */
        @JavascriptInterface
        fun editAIKey(token: String, provider: String) {
            if (token != bridgeToken || provider !in AIClient.ENDPOINTS) return
            runOnUiThread {
                val input = EditText(this@MainActivity).apply {
                    hint = "Paste your $provider API key"
                    inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                }
                val refresh = {
                    webView.evaluateJavascript("window.dispatchEvent(new Event('skydive-keys-changed'))", null)
                }
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("Your API key")
                    .setView(input)
                    .setPositiveButton("Save") { _, _ ->
                        val key = input.text.toString().trim()
                        if (key.isNotEmpty()) keyStore.save(provider, key)
                        refresh()
                    }
                    .setNeutralButton("Remove") { _, _ ->
                        keyStore.remove(provider)
                        refresh()
                    }
                    .setNegativeButton("Cancel", null)
                    .show()
            }
        }

        @JavascriptInterface
        fun aiRequest(token: String, provider: String, body: String, requestId: String) {
            if (token != bridgeToken || !requestId.matches(Regex("[A-Za-z0-9_]+"))) return
            thread {
                reply(requestId, AIClient.post(provider, keyStore.read(provider), body))
            }
        }

        @JavascriptInterface
        fun aiModels(token: String, provider: String, requestId: String) {
            if (token != bridgeToken || !requestId.matches(Regex("[A-Za-z0-9_]+"))) return
            thread {
                reply(requestId, AIClient.models(provider, keyStore.read(provider)))
            }
        }

        private fun reply(requestId: String, result: Pair<Int, String>) {
            val encoded = Base64.encodeToString(result.second.toByteArray(), Base64.NO_WRAP)
            runOnUiThread {
                webView.evaluateJavascript("window.__skydiveAIResult('$requestId', ${result.first}, '$encoded')", null)
            }
        }

        @JavascriptInterface
        fun saveFile(base64: String, fileName: String, mimeType: String): Boolean {
            val saved = runCatching {
                val bytes = Base64.decode(base64, Base64.DEFAULT)
                val safeName = fileName.replace(Regex("[\\\\/:*?\"<>|]"), "_")
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                        put(MediaStore.Downloads.MIME_TYPE, mimeType.substringBefore(';'))
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)!!
                    contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
                } else {
                    File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), safeName).writeBytes(bytes)
                }
            }.isSuccess
            runOnUiThread {
                val message = if (saved) "Saved $fileName" else "Could not save $fileName"
                Toast.makeText(this@MainActivity, message, Toast.LENGTH_SHORT).show()
            }
            return saved
        }

        @JavascriptInterface
        fun hasContactsPermission(): Boolean =
            ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED

        @JavascriptInterface
        fun requestContactsPermission(): Boolean {
            if (hasContactsPermission()) return true
            runOnUiThread { contactsPermission.launch(Manifest.permission.READ_CONTACTS) }
            return false
        }

        @JavascriptInterface
        fun listContacts(token: String): String {
            if (token != bridgeToken || !hasContactsPermission()) return "[]"
            val result = JSONArray()
            val projection = arrayOf(
                ContactsContract.CommonDataKinds.Phone.CONTACT_ID,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER
            )
            contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                projection,
                null,
                null,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " COLLATE NOCASE ASC"
            )?.use { cursor ->
                val idIndex = cursor.getColumnIndexOrThrow(ContactsContract.CommonDataKinds.Phone.CONTACT_ID)
                val nameIndex = cursor.getColumnIndexOrThrow(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
                val numberIndex = cursor.getColumnIndexOrThrow(ContactsContract.CommonDataKinds.Phone.NUMBER)
                val seen = HashSet<String>()
                while (cursor.moveToNext() && result.length() < 500) {
                    val id = cursor.getString(idIndex) ?: continue
                    val number = cursor.getString(numberIndex)?.trim().orEmpty()
                    val name = cursor.getString(nameIndex)?.trim().orEmpty()
                    val unique = "$id:$number"
                    if (name.isBlank() || number.isBlank() || !seen.add(unique)) continue
                    result.put(JSONObject().apply {
                        put("id", unique)
                        put("name", name)
                        put("phone", number)
                        put("role", "Contact")
                        put("lastContacted", "")
                    })
                }
            }
            return result.toString()
        }

        @JavascriptInterface
        fun isPlayBuild(): Boolean = BuildConfig.PLAY

        @JavascriptInterface
        fun aiImage(token: String, provider: String, model: String, body: String, requestId: String) {
            if (token != bridgeToken || !requestId.matches(Regex("[A-Za-z0-9_]+"))) return
            thread {
                reply(requestId, AIClient.image(provider, model, keyStore.read(provider), body))
            }
        }

        @JavascriptInterface
        fun versionCode(): Int = BuildConfig.VERSION_CODE

        @JavascriptInterface
        fun installUpdate(token: String) {
            if (token != bridgeToken) return
            runOnUiThread { runCatching { updater.install() } }
        }

        @JavascriptInterface
        fun hasNotificationFeature(): Boolean = BuildConfig.FULL_ACCESS

        @JavascriptInterface
        fun openNotificationAccessSettings() {
            runCatching { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }

        @JavascriptInterface
        fun hasNotificationAccess(): Boolean = SkyDiveNotificationListener.hasAccess(this@MainActivity)

        @JavascriptInterface
        fun listNotifications(token: String): String =
            if (token == bridgeToken) SkyDiveNotificationListener.readStored(this@MainActivity) else "[]"

        @JavascriptInterface
        fun clearNotifications(token: String): Boolean {
            if (token != bridgeToken) return false
            SkyDiveNotificationListener.clearStored(this@MainActivity)
            return true
        }

        @JavascriptInterface
        fun dismissNotification(token: String, id: String): Boolean {
            if (token != bridgeToken) return false
            SkyDiveNotificationListener.dismissStored(this@MainActivity, id)
            return true
        }

        @JavascriptInterface
        fun dial(number: String): Boolean {
            return runCatching {
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$number")).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(intent)
                true
            }.getOrDefault(false)
        }

        @JavascriptInterface
        fun composeSms(recipient: String, body: String): Boolean {
            return runCatching {
                val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$recipient")).apply {
                    putExtra("sms_body", body)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(intent)
                true
            }.getOrDefault(false)
        }

        @JavascriptInterface
        fun batteryLevel(): Int {
            val manager = getSystemService(BATTERY_SERVICE) as? BatteryManager ?: return -1
            return manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY).takeIf { it in 0..100 } ?: -1
        }

        @JavascriptInterface
        fun vibrate(ms: Long) {
            runCatching {
                val v = getSystemService(Vibrator::class.java) ?: return
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(5, 80), VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    @Suppress("DEPRECATION")
                    v.vibrate(ms.coerceIn(5, 80))
                }
            }
        }

        @JavascriptInterface
        fun openDefaultLauncherSettings() {
            startActivity(Intent(Settings.ACTION_HOME_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }
}
