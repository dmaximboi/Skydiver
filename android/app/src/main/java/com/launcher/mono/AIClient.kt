package com.launcher.mono

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Sends a request to a fixed provider address, so a key can only reach its own provider. */
object AIClient {
    val ENDPOINTS = mapOf(
        "gemini" to "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "openai" to "https://api.openai.com/v1/chat/completions",
        "claude" to "https://api.anthropic.com/v1/messages",
        "deepseek" to "https://api.deepseek.com/chat/completions",
    )

    fun post(provider: String, key: String?, body: String): Pair<Int, String> {
        val url = ENDPOINTS[provider]
        if (url == null || key == null) return 401 to error("Add your API key in Settings.")
        return runCatching {
            val connection = URL(url).openConnection() as HttpURLConnection
            try {
                connection.requestMethod = "POST"
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 15_000
                connection.readTimeout = 90_000
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                if (provider == "claude") {
                    connection.setRequestProperty("x-api-key", key)
                    connection.setRequestProperty("anthropic-version", "2023-06-01")
                } else {
                    connection.setRequestProperty("Authorization", "Bearer $key")
                }
                connection.outputStream.use { it.write(body.toByteArray()) }
                val status = connection.responseCode
                val stream = if (status < 400) connection.inputStream else connection.errorStream
                status to (stream?.bufferedReader()?.use { it.readText() } ?: "")
            } finally {
                connection.disconnect()
            }
        }.getOrElse { 0 to error("Could not reach the AI provider. Check your internet.") }
    }

    private fun error(message: String) =
        JSONObject().put("error", JSONObject().put("message", message)).toString()
}
