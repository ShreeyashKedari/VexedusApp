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
        SensorManager.getQuaternionFromVector(orientationQuaternion, event.values)
        val w = orientationQuaternion[0].toDouble()
        val x = orientationQuaternion[1].toDouble()
        val y = orientationQuaternion[2].toDouble()
        val z = orientationQuaternion[3].toDouble()
        runOnUiThread {
            if (::web.isInitialized) web.evaluateJavascript("if(window.onHeadPose)window.onHeadPose($w,$x,$y,$z);", null)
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