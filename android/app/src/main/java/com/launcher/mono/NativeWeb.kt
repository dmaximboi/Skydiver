package com.launcher.mono

import android.util.Base64
import android.webkit.JavascriptInterface
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.URL
import java.nio.charset.Charset
import java.util.concurrent.Executors

/**
 * Lets the launcher read public web pages, feeds and images without browser CORS limits.
 * Only public https hosts are reachable, so a page the AI reads cannot steer it into the home network.
 */
class NativeWeb(
    private val validToken: (String) -> Boolean,
    private val send: (id: String, status: Int, type: String, base64: String) -> Unit
) {
    private val pool = Executors.newFixedThreadPool(6)

    @JavascriptInterface
    fun fetch(token: String, url: String, id: String, binary: Boolean) {
        if (!validToken(token) || !id.matches(Regex("[A-Za-z0-9_]+"))) return
        pool.execute {
            val result = runCatching { get(url, binary) }.getOrNull()
            if (result == null) {
                send(id, 0, "", "")
            } else {
                send(id, result.first, result.second, Base64.encodeToString(result.third, Base64.NO_WRAP))
            }
        }
    }

    private fun isPublic(address: InetAddress): Boolean {
        if (address.isAnyLocalAddress || address.isLoopbackAddress || address.isLinkLocalAddress ||
            address.isSiteLocalAddress || address.isMulticastAddress
        ) return false
        val bytes = address.address
        val first = bytes[0].toInt() and 0xff
        // IPv6 unique local (fc00::/7) and carrier-grade NAT (100.64.0.0/10).
        if (bytes.size == 16) return first and 0xfe != 0xfc
        return !(first == 0 || (first == 100 && (bytes[1].toInt() and 0xc0) == 64))
    }

    private fun get(start: String, binary: Boolean): Triple<Int, String, ByteArray> {
        var url = URL(start.replaceFirst(Regex("^http://", RegexOption.IGNORE_CASE), "https://"))
        repeat(5) {
            require(url.protocol == "https" && InetAddress.getAllByName(url.host).all(::isPublic))
            val connection = url.openConnection() as HttpURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 10_000
                connection.readTimeout = 20_000
                connection.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) SkyDive/1.0")
                val status = connection.responseCode
                if (status in 300..399) {
                    val next = connection.getHeaderField("Location") ?: return Triple(status, "", ByteArray(0))
                    url = URL(url, next)
                    return@repeat
                }
                val type = connection.contentType.orEmpty()
                if (status !in 200..299) return Triple(status, type, ByteArray(0))
                val limit = if (binary) 8_000_000 else 3_000_000
                var bytes = connection.inputStream.use { read(it, limit + 1) }
                if (bytes.size > limit) {
                    require(!binary)
                    bytes = bytes.copyOf(limit)
                }
                if (!binary) {
                    // The page reads text as UTF-8, so convert anything else here.
                    val name = Regex("charset=\"?([A-Za-z0-9_\\-]+)", RegexOption.IGNORE_CASE).find(type)?.groupValues?.get(1)
                    val charset = name?.let { runCatching { Charset.forName(it) }.getOrNull() }
                    if (charset != null && charset != Charsets.UTF_8) bytes = String(bytes, charset).toByteArray()
                }
                return Triple(status, type, bytes)
            } finally {
                connection.disconnect()
            }
        }
        return Triple(0, "", ByteArray(0))
    }

    private fun read(input: InputStream, max: Int): ByteArray {
        val out = ByteArrayOutputStream()
        val buffer = ByteArray(16_384)
        while (out.size() < max) {
            val n = input.read(buffer, 0, minOf(buffer.size, max - out.size()))
            if (n < 0) break
            out.write(buffer, 0, n)
        }
        return out.toByteArray()
    }
}
