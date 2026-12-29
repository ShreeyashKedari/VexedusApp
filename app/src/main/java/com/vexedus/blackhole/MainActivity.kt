package com.vexedus.blackhole

import android.app.Activity
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.webkit.WebViewAssetLoader
import java.util.Locale

class MainActivity : Activity(), TextToSpeech.OnInitListener, SensorEventListener {
    private lateinit var web: WebView
    private lateinit var sensorManager: SensorManager
    private var rotationSensor: Sensor? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var tracking = false
    private val rotationMatrix = FloatArray(9)
    private val remappedRotationMatrix = FloatArray(9)
    private val orientationQuaternion = FloatArray(4)
    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        tts = TextToSpeech(this, this)
        sensorManager = getSystemService(SENSOR_SERVICE) as SensorManager
        rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        WebView.setWebContentsDebuggingEnabled(true)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: android.webkit.WebResourceRequest): android.webkit.WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
                override fun onReceivedError(view: WebView, request: android.webkit.WebResourceRequest, error: android.webkit.WebResourceError) {
                    Log.e("VEXEDUS", "Web resource error: ${request.url} / ${error.description}")
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                    Log.d("VEXEDUS_JS", "${message.message()} at ${message.sourceId()}:${message.lineNumber()}")
                    return true
                }
            }
            addJavascriptInterface(VoiceBridge(), "Vexedus")
        }
        setContentView(web)
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html")
        hideSystemUi()
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (ttsReady) {
            val result = tts?.setLanguage(Locale.UK)
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) tts?.setLanguage(Locale.getDefault())
            tts?.setSpeechRate(0.91f)
            tts?.setPitch(1.0f)
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {}
                    override fun onDone(utteranceId: String?) {
                        runOnUiThread { if (::web.isInitialized) web.evaluateJavascript("if(window.onSpeechDone)window.onSpeechDone();", null) }
                    }
                    override fun onError(utteranceId: String?) {}
                    override fun onRangeStart(utteranceId: String?, start: Int, end: Int, frame: Int) {
                        if (utteranceId == "vexedus-lesson") {
                            runOnUiThread {
                                if (::web.isInitialized) web.evaluateJavascript("if(window.onSpeechRange)window.onSpeechRange($start,$end);", null)
                            }
                        }
                    }
                })
            }
        }
    }

    inner class VoiceBridge {
        @JavascriptInterface fun speak(text: String) {
            runOnUiThread { if (ttsReady) tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "vexedus-lesson") }
        }
        @JavascriptInterface fun stop() { runOnUiThread { tts?.stop() } }
        @JavascriptInterface fun startHeadTracking() {
            runOnUiThread {
                val sensor = rotationSensor
                if (sensor != null && !tracking) {
                    tracking = sensorManager.registerListener(this@MainActivity, sensor, SensorManager.SENSOR_DELAY_GAME)
                    Log.i("VEXEDUS", "Phone head tracking started")
                } else if (sensor == null) Log.w("VEXEDUS", "Rotation vector sensor unavailable")
            }
        }
        @JavascriptInterface fun stopHeadTracking() {
            runOnUiThread { if (tracking) sensorManager.unregisterListener(this@MainActivity); tracking = false }
        }
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!tracking || event.sensor.type != Sensor.TYPE_ROTATION_VECTOR) return
        // Convert the sensor's natural-device axes into the current screen axes.
        // Without this remap, landscape VR viewers can appear not to track correctly.
        SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
        val rotation = windowManager.defaultDisplay.rotation
        val (axisX, axisY) = when (rotation) {
            android.view.Surface.ROTATION_90 -> SensorManager.AXIS_Y to SensorManager.AXIS_MINUS_X
            android.view.Surface.ROTATION_180 -> SensorManager.AXIS_MINUS_X to SensorManager.AXIS_MINUS_Y
            android.view.Surface.ROTATION_270 -> SensorManager.AXIS_MINUS_Y to SensorManager.AXIS_X
            else -> SensorManager.AXIS_X to SensorManager.AXIS_Y
        }
        SensorManager.remapCoordinateSystem(rotationMatrix, axisX, axisY, remappedRotationMatrix)
        matrixToQuaternion(remappedRotationMatrix, orientationQuaternion)
        val w = orientationQuaternion[0].toDouble()
        val x = orientationQuaternion[1].toDouble()
        val y = orientationQuaternion[2].toDouble()
        val z = orientationQuaternion[3].toDouble()
        runOnUiThread {
            if (::web.isInitialized) web.evaluateJavascript("if(window.onHeadPose)window.onHeadPose($w,$x,$y,$z);", null)
        }
    }

    private fun matrixToQuaternion(m: FloatArray, q: FloatArray) {
        val trace = m[0] + m[4] + m[8]
        if (trace > 0f) {
            val s = kotlin.math.sqrt(trace + 1f) * 2f
            q[0] = 0.25f * s
            q[1] = (m[7] - m[5]) / s
            q[2] = (m[2] - m[6]) / s
            q[3] = (m[3] - m[1]) / s
        } else if (m[0] > m[4] && m[0] > m[8]) {
            val s = kotlin.math.sqrt(1f + m[0] - m[4] - m[8]) * 2f
            q[0] = (m[7] - m[5]) / s
            q[1] = 0.25f * s
            q[2] = (m[1] + m[3]) / s
            q[3] = (m[2] + m[6]) / s
        } else if (m[4] > m[8]) {
            val s = kotlin.math.sqrt(1f + m[4] - m[0] - m[8]) * 2f
            q[0] = (m[2] - m[6]) / s
            q[1] = (m[1] + m[3]) / s
            q[2] = 0.25f * s
            q[3] = (m[5] + m[7]) / s
        } else {
            val s = kotlin.math.sqrt(1f + m[8] - m[0] - m[4]) * 2f
            q[0] = (m[3] - m[1]) / s
            q[1] = (m[2] + m[6]) / s
            q[2] = (m[5] + m[7]) / s
            q[3] = 0.25f * s
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

    private fun hideSystemUi() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN)
    }
    override fun onWindowFocusChanged(hasFocus: Boolean) { super.onWindowFocusChanged(hasFocus); if (hasFocus) hideSystemUi() }
    override fun onDestroy() {
        if (tracking) sensorManager.unregisterListener(this)
        web.stopLoading(); web.destroy(); tts?.stop(); tts?.shutdown()
        super.onDestroy()
    }
}