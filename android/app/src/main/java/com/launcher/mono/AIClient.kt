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

    private val MODEL_LISTS = mapOf(
        "gemini" to "https://generativelanguage.googleapis.com/v1beta/openai/models",
        "openai" to "https://api.openai.com/v1/models",
        "claude" to "https://api.anthropic.com/v1/models?limit=100",
        "deepseek" to "https://api.deepseek.com/models",
    )

    fun post(provider: String, key: String?, body: String) = send(provider, ENDPOINTS[provider], key, body)

    /** Picture generation, for the two providers that offer it. The model name may not change the host or path. */
    fun image(provider: String, model: String, key: String?, body: String): Pair<Int, String> {
        val url = when {
            !model.matches(Regex("[A-Za-z0-9][A-Za-z0-9._-]*")) -> null
            provider == "openai" -> "https://api.openai.com/v1/images/generations"
            provider == "gemini" -> "https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent"
            else -> null
        }
        return send(if (provider == "gemini") "gemini-native" else provider, url, key, body)
    }

    fun models(provider: String, key: String?) = send(provider, MODEL_LISTS[provider], key, null)

    private fun send(provider: String, url: String?, key: String?, body: String?): Pair<Int, String> {
        if (url == null || key == null) return 401 to error("Add your API key in Settings.")
        return runCatching {
            val connection = URL(url).openConnection() as HttpURLConnection
            try {
                connection.requestMethod = if (body == null) "GET" else "POST"
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 15_000
                connection.readTimeout = 180_000
                if (provider == "claude") {
                    connection.setRequestProperty("x-api-key", key)
                    connection.setRequestProperty("anthropic-version", "2023-06-01")
                } else if (provider == "gemini-native") {
                    connection.setRequestProperty("x-goog-api-key", key)
                } else {
                    connection.setRequestProperty("Authorization", "Bearer $key")
                }
                if (body != null) {
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    connection.outputStream.use { it.write(body.toByteArray()) }
                }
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
