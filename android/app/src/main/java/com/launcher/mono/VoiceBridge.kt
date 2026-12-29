package com.launcher.mono

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.webkit.JavascriptInterface
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat

/** Android WebView has no speech APIs, so listening and speaking happen natively. */
class VoiceBridge(
    private val activity: MainActivity,
    private val validToken: (String) -> Boolean,
    private val send: (event: String, id: String, data: String) -> Unit
) {
    private var recognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var waitingId: String? = null

    private val microphone =
        activity.registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val id = waitingId ?: return@registerForActivityResult
            waitingId = null
            if (granted) start(id) else send("error", id, "Microphone permission was denied.")
        }

    @JavascriptInterface
    fun listen(token: String, id: String) {
        if (!validToken(token)) return
        activity.runOnUiThread {
            val allowed = ContextCompat.checkSelfPermission(activity, Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
            if (allowed) {
                start(id)
            } else {
                waitingId = id
                microphone.launch(Manifest.permission.RECORD_AUDIO)
            }
        }
    }

    // The phone's recognizer notices when the user stops talking.
    private fun start(id: String) {
        stopRecognizer()
        if (!SpeechRecognizer.isRecognitionAvailable(activity)) {
            send("error", id, "This phone has no speech recognition service.")
            return
        }
        recognizer = SpeechRecognizer.createSpeechRecognizer(activity).apply {
            setRecognitionListener(object : RecognitionListener {
                private fun text(results: Bundle?) =
                    results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""
                override fun onResults(results: Bundle?) = send("done", id, text(results))
                override fun onPartialResults(partial: Bundle?) = send("partial", id, text(partial))
                override fun onError(error: Int) {
                    val quiet = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                    if (quiet) send("done", id, "") else send("error", id, "Voice recognition stopped (code $error).")
                }
                override fun onReadyForSpeech(params: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
            startListening(
                Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            )
        }
    }

    private fun stopRecognizer() {
        recognizer?.destroy()
        recognizer = null
    }

    @JavascriptInterface
    fun speak(token: String, text: String, rate: Float, id: String) {
        if (!validToken(token)) return
        activity.runOnUiThread {
            fun say() {
                tts?.setSpeechRate(rate.coerceIn(0.5f, 2f))
                tts?.speak(text.take(3900), TextToSpeech.QUEUE_FLUSH, null, id)
            }
            if (ttsReady) {
                say()
            } else {
                tts = TextToSpeech(activity) { state ->
                    ttsReady = state == TextToSpeech.SUCCESS
                    if (!ttsReady) {
                        send("error", id, "This phone has no text-to-speech voice.")
                    } else {
                        tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                            override fun onStart(utteranceId: String) {}
                            override fun onDone(utteranceId: String) = send("done", utteranceId, "")
                            @Deprecated("Deprecated in Java")
                            override fun onError(utteranceId: String) = send("done", utteranceId, "")
                        })
                        say()
                    }
                }
            }
        }
    }

    @JavascriptInterface
    fun stop(token: String) {
        if (!validToken(token)) return
        activity.runOnUiThread {
            stopRecognizer()
            tts?.stop()
        }
    }

    fun release() {
        stopRecognizer()
        tts?.shutdown()
    }
}
