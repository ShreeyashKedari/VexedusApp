package com.vexedus.blackhole

import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.Surface
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.util.Locale

class MainActivity : Activity(), TextToSpeech.OnInitListener, SensorEventListener {
    private lateinit var web: WebView
    private lateinit var sensorManager: SensorManager
    private lateinit var audioManager: AudioManager
    private var vibrator: Vibrator? = null
    private var rotationSensor: Sensor? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var tracking = false
    private var vrImmersive = false
    private var hapticsEnabled = true
    private var speechRate = 0.94f
    private var narrationVolume = 1.0f
    private var currentSpeechLang = "en"
    private var audioFocusRequest: AudioFocusRequest? = null
    private var lightSystemChrome = false
    private var backCallback: OnBackInvokedCallback? = null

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

        audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        vibrator = resolveVibrator()

        val ttsAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        tts = TextToSpeech(this, this).apply {
            setAudioAttributes(ttsAttributes)
        }
        audioFocusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(ttsAttributes)
            .setWillPauseWhenDucked(false)
            .setOnAudioFocusChangeListener { change ->
                if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
                    tts?.stop()
                    notifyJs("if(window.onSpeechDone)window.onSpeechDone(true);")
                }
            }
            .build()

        // Allow WebView debugging only for debug builds
        val isDebuggable = (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
        WebView.setWebContentsDebuggingEnabled(isDebuggable)

        web = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0A0F14"))
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    return if (request.url.host == "appassets.androidplatform.net") {
                        assetLoader.shouldInterceptRequest(request.url)
                    } else {
                        null
                    }
                }

                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    Log.e("VEXEDUS", "Web resource error: ${request.url} / ${error.description}")
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                    Log.d("VEXEDUS_JS", "${message.message()} at ${message.sourceId()}:${message.lineNumber()}")
                    return true
                }
            }
            addJavascriptInterface(VexedusBridge(), "Vexedus")
        }

        setContentView(web)
        applySystemChrome(isLight = false)
        registerBackHandler()
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html")
    }

    private fun resolveVibrator(): Vibrator? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }
        } catch (e: Exception) {
            Log.w("VEXEDUS", "Vibrator unavailable", e)
            null
        }
    }

    private fun registerBackHandler() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val cb = OnBackInvokedCallback { dispatchBackToWeb() }
            backCallback = cb
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb)
        }
    }

    @Deprecated("Handled via OnBackInvokedCallback on API 33+")
    override fun onBackPressed() {
        dispatchBackToWeb()
    }

    private fun dispatchBackToWeb() {
        if (::web.isInitialized) {
            web.evaluateJavascript(
                "(function(){ return (window.onAndroidBack && window.onAndroidBack()) ? 'handled' : 'exit'; })();"
            ) { result ->
                if (result != "\"handled\"") {
                    finish()
                }
            }
        } else {
            finish()
        }
    }

    private fun notifyJs(script: String) {
        runOnUiThread {
            if (::web.isInitialized) {
                web.evaluateJavascript(script, null)
            }
        }
    }

    private fun isSystemHapticsEnabled(): Boolean {
        return try {
            Settings.System.getInt(contentResolver, Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) != 0
        } catch (_: Exception) {
            true
        }
    }

    private fun isReducedMotionEnabled(): Boolean {
        return try {
            Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
        } catch (_: Exception) {
            false
        }
    }

    private fun isRingerNormal(): Boolean {
        return try {
            audioManager.ringerMode == AudioManager.RINGER_MODE_NORMAL
        } catch (_: Exception) {
            true
        }
    }

    private fun requestNarrationFocus() {
        try {
            audioFocusRequest?.let { audioManager.requestAudioFocus(it) }
        } catch (e: Exception) {
            Log.w("VEXEDUS", "Audio focus request failed", e)
        }
    }

    private fun abandonNarrationFocus() {
        try {
            audioFocusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
        } catch (_: Exception) {
        }
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (ttsReady) {
            val result = tts?.setLanguage(Locale.UK)
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts?.setLanguage(Locale.getDefault())
            }
            tts?.setSpeechRate(speechRate)
            tts?.setPitch(1.0f)
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {
                    notifyJs("if(window.onSpeechStart)window.onSpeechStart();")
                }

                override fun onDone(utteranceId: String?) {
                    abandonNarrationFocus()
                    notifyJs("if(window.onSpeechDone)window.onSpeechDone(false);")
                }

                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    abandonNarrationFocus()
                    notifyJs("if(window.onSpeechError)window.onSpeechError('Narration failed');")
                }

                override fun onError(utteranceId: String?, errorCode: Int) {
                    abandonNarrationFocus()
                    notifyJs("if(window.onSpeechError)window.onSpeechError('TTS error $errorCode');")
                }

                override fun onRangeStart(utteranceId: String?, start: Int, end: Int, frame: Int) {
                    if (utteranceId == "vexedus-lesson") {
                        notifyJs("if(window.onSpeechRange)window.onSpeechRange($start,$end);")
                    }
                }
            })
            notifyJs("if(window.onDeviceStateChange)window.onDeviceStateChange();")
        } else {
            Log.w("VEXEDUS", "TTS initialization failed: $status")
        }
    }

    private fun performSemanticHaptic(kind: String) {
        if (!hapticsEnabled || !isSystemHapticsEnabled() || !::web.isInitialized) return
        val v = vibrator
        try {
            when (kind) {
                "tap" -> {
                    web.performHapticFeedback(
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1)
                            HapticFeedbackConstants.KEYBOARD_TAP
                        else HapticFeedbackConstants.VIRTUAL_KEY
                    )
                }
                "select", "toggle" -> {
                    web.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                }
                "confirm" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        web.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
                    } else if (v?.hasVibrator() == true) {
                        v.vibrate(VibrationEffect.createOneShot(18, 95))
                    } else {
                        web.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
                    }
                }
                "success" -> {
                    if (v?.hasVibrator() == true) {
                        v.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 14, 55, 20), intArrayOf(0, 80, 0, 130), -1))
                    } else {
                        web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                    }
                }
                "complete" -> {
                    if (v?.hasVibrator() == true) {
                        v.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 16, 48, 16, 48, 28), intArrayOf(0, 75, 0, 105, 0, 155), -1))
                    } else {
                        web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                    }
                }
                "error" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        web.performHapticFeedback(HapticFeedbackConstants.REJECT)
                    } else if (v?.hasVibrator() == true) {
                        v.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 26, 42, 26), intArrayOf(0, 140, 0, 120), -1))
                    } else {
                        web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                    }
                }
            }
        } catch (e: Exception) {
            Log.w("VEXEDUS", "Haptic error ($kind)", e)
        }
    }

    private fun applySystemChrome(isLight: Boolean) {
        lightSystemChrome = isLight
        val barColor = Color.parseColor(if (isLight) "#F4F6F8" else "#0A0F14")
        val navColor = Color.parseColor(if (isLight) "#FFFFFF" else "#0F161D")
        window.statusBarColor = barColor
        window.navigationBarColor = navColor
        if (::web.isInitialized) {
            web.setBackgroundColor(barColor)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.let { ctrl ->
                if (vrImmersive) {
                    ctrl.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                    ctrl.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                } else {
                    ctrl.show(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                    val lightMask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                    ctrl.setSystemBarsAppearance(if (isLight) lightMask else 0, lightMask)
                }
            }
        } else {
            @Suppress("DEPRECATION")
            val baseFlags = if (vrImmersive) {
                (View.SYSTEM_UI_FLAG_FULLSCREEN or
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                    View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN)
            } else {
                var f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                if (isLight) {
                    f = f or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                }
                f
            }
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = baseFlags
        }
    }

    inner class VexedusBridge {
        private fun resolveLocale(langTag: String): Locale {
            return when {
                langTag.startsWith("hi", ignoreCase = true) -> Locale("hi", "IN")
                langTag.startsWith("en-IN", ignoreCase = true) -> Locale("en", "IN")
                langTag.startsWith("en-US", ignoreCase = true) -> Locale.US
                else -> Locale.UK
            }
        }

        private fun applyTtsLocale(langTag: String): Boolean {
            if (!ttsReady || tts == null) return false
            val targetLocale = resolveLocale(langTag)
            currentSpeechLang = targetLocale.language
            val rc = tts?.setLanguage(targetLocale) ?: TextToSpeech.LANG_NOT_SUPPORTED
            return rc != TextToSpeech.LANG_MISSING_DATA && rc != TextToSpeech.LANG_NOT_SUPPORTED
        }

        @JavascriptInterface
        fun setSpeechLanguage(langTag: String): Boolean {
            val targetLocale = resolveLocale(langTag)
            val avail = if (ttsReady && tts != null) {
                try { tts?.isLanguageAvailable(targetLocale) ?: TextToSpeech.LANG_NOT_SUPPORTED } catch (_: Exception) { TextToSpeech.LANG_NOT_SUPPORTED }
            } else {
                TextToSpeech.LANG_NOT_SUPPORTED
            }
            runOnUiThread { applyTtsLocale(langTag) }
            return avail != TextToSpeech.LANG_MISSING_DATA && avail != TextToSpeech.LANG_NOT_SUPPORTED
        }

        @JavascriptInterface
        fun speak(text: String) {
            speakInLanguage(text, currentSpeechLang)
        }

        @JavascriptInterface
        fun speakInLanguage(text: String, langTag: String) {
            val safe = text.take(4000)
            runOnUiThread {
                if (!ttsReady || tts == null) {
                    notifyJs("if(window.onSpeechError)window.onSpeechError('Speech engine unavailable');")
                    return@runOnUiThread
                }
                if (langTag.isNotBlank() && !langTag.equals(currentSpeechLang, ignoreCase = true)) {
                    applyTtsLocale(langTag)
                }
                requestNarrationFocus()
                tts?.setSpeechRate(speechRate)
                val params = Bundle().apply {
                    putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, narrationVolume)
                }
                val rc = tts?.speak(safe, TextToSpeech.QUEUE_FLUSH, params, "vexedus-lesson")
                if (rc != TextToSpeech.SUCCESS) {
                    abandonNarrationFocus()
                    notifyJs("if(window.onSpeechError)window.onSpeechError('Could not start narration');")
                }
            }
        }

        @JavascriptInterface
        fun stop() {
            runOnUiThread {
                tts?.stop()
                abandonNarrationFocus()
            }
        }

        @JavascriptInterface
        fun setSpeechRate(rate: Float) {
            speechRate = rate.coerceIn(0.65f, 1.4f)
            runOnUiThread { tts?.setSpeechRate(speechRate) }
        }

        @JavascriptInterface
        fun setNarrationVolume(volume: Float) {
            narrationVolume = volume.coerceIn(0f, 1f)
        }

        @JavascriptInterface
        fun getVoices(): String {
            val arr = org.json.JSONArray()
            if (ttsReady && tts != null) {
                try {
                    val voices = tts?.voices ?: emptySet()
                    voices.filter { (it.locale.language == "en" || it.locale.language == "hi") && !it.isNetworkConnectionRequired }
                        .sortedWith(compareBy({ it.locale.language }, { it.name }))
                        .take(24)
                        .forEach { v ->
                            arr.put(JSONObject().apply {
                                put("name", v.name)
                                put("locale", v.locale.toLanguageTag())
                                put("language", v.locale.language)
                                put("quality", v.quality)
                            })
                        }
                } catch (e: Exception) {
                    Log.w("VEXEDUS", "Voice list unavailable", e)
                }
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun setVoice(voiceName: String): Boolean {
            if (!ttsReady || tts == null || voiceName.isBlank()) return false
            return try {
                val match = tts?.voices?.firstOrNull { it.name == voiceName }
                if (match != null) {
                    tts?.voice = match
                    currentSpeechLang = match.locale.language
                    true
                } else {
                    false
                }
            } catch (e: Exception) {
                Log.w("VEXEDUS", "Voice selection failed", e)
                false
            }
        }

        @JavascriptInterface
        fun haptic(kind: String) {
            val allowed = when (kind) {
                "tap", "select", "toggle", "confirm", "success", "complete", "error" -> kind
                else -> return
            }
            runOnUiThread { performSemanticHaptic(allowed) }
        }

        @JavascriptInterface
        fun setHapticsEnabled(enabled: Boolean) {
            hapticsEnabled = enabled
        }

        @JavascriptInterface
        fun setSystemChrome(isLight: Boolean) {
            runOnUiThread { applySystemChrome(isLight) }
        }

        @JavascriptInterface
        fun setVrImmersive(enabled: Boolean) {
            runOnUiThread {
                vrImmersive = enabled
                applySystemChrome(lightSystemChrome)
            }
        }

        @JavascriptInterface
        fun setPreferredOrientation(mode: String) {
            runOnUiThread {
                requestedOrientation = when (mode) {
                    "landscape" -> android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    "portrait" -> android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                    else -> android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
                }
            }
        }

        @JavascriptInterface
        fun startHeadTracking() {
            runOnUiThread {
                val sensor = rotationSensor
                if (sensor != null && !tracking) {
                    tracking = sensorManager.registerListener(this@MainActivity, sensor, SensorManager.SENSOR_DELAY_GAME)
                    Log.i("VEXEDUS", "Phone head tracking started")
                } else if (sensor == null) {
                    Log.w("VEXEDUS", "Rotation vector sensor unavailable")
                }
            }
        }

        @JavascriptInterface
        fun stopHeadTracking() {
            runOnUiThread {
                if (tracking) sensorManager.unregisterListener(this@MainActivity)
                tracking = false
            }
        }

        @JavascriptInterface
        fun getDeviceState(): String {
            val pkg = try {
                packageManager.getPackageInfo(packageName, 0)
            } catch (_: Exception) {
                null
            }
            val lowRam = try {
                val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                am.isLowRamDevice
            } catch (_: Exception) {
                false
            }
            val hasHindiTts = if (ttsReady && tts != null) {
                try {
                    val rc = tts?.isLanguageAvailable(Locale("hi", "IN")) ?: TextToSpeech.LANG_NOT_SUPPORTED
                    rc != TextToSpeech.LANG_MISSING_DATA && rc != TextToSpeech.LANG_NOT_SUPPORTED
                } catch (_: Exception) {
                    false
                }
            } else {
                false
            }
            val json = JSONObject().apply {
                put("reducedMotion", isReducedMotionEnabled())
                put("systemHaptics", isSystemHapticsEnabled())
                put("hasVibrator", vibrator?.hasVibrator() == true)
                put("ringerNormal", isRingerNormal())
                put("hasRotationSensor", rotationSensor != null)
                put("ttsReady", ttsReady)
                put("hasHindiTts", hasHindiTts)
                put("lowRamDevice", lowRam)
                put("sdkInt", Build.VERSION.SDK_INT)
                put("versionName", pkg?.versionName ?: "2.1")
                put("versionCode", if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) pkg?.longVersionCode ?: 7L else 7L)
            }
            return json.toString()
        }

        @JavascriptInterface
        fun exitApp() {
            runOnUiThread { finish() }
        }
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!tracking || event.sensor.type != Sensor.TYPE_ROTATION_VECTOR) return
        SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
        val rotation = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            display?.rotation ?: Surface.ROTATION_0
        } else {
            @Suppress("DEPRECATION")
            windowManager.defaultDisplay.rotation
        }
        val (axisX, axisY) = when (rotation) {
            Surface.ROTATION_90 -> SensorManager.AXIS_Y to SensorManager.AXIS_MINUS_X
            Surface.ROTATION_180 -> SensorManager.AXIS_MINUS_X to SensorManager.AXIS_MINUS_Y
            Surface.ROTATION_270 -> SensorManager.AXIS_MINUS_Y to SensorManager.AXIS_X
            else -> SensorManager.AXIS_X to SensorManager.AXIS_Y
        }
        SensorManager.remapCoordinateSystem(rotationMatrix, axisX, axisY, remappedRotationMatrix)
        matrixToQuaternion(remappedRotationMatrix, orientationQuaternion)
        val w = orientationQuaternion[0].toDouble()
        val x = orientationQuaternion[1].toDouble()
        val y = orientationQuaternion[2].toDouble()
        val z = orientationQuaternion[3].toDouble()
        notifyJs("if(window.onHeadPose)window.onHeadPose($w,$x,$y,$z);")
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

    override fun onPause() {
        super.onPause()
        if (tracking) sensorManager.unregisterListener(this)
        notifyJs("if(window.onAndroidPause)window.onAndroidPause();")
    }

    override fun onResume() {
        super.onResume()
        if (tracking) {
            rotationSensor?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) }
        }
        applySystemChrome(lightSystemChrome)
        notifyJs("if(window.onAndroidResume)window.onAndroidResume();")
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applySystemChrome(lightSystemChrome)
    }

    override fun onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backCallback?.let { onBackInvokedDispatcher.unregisterOnBackInvokedCallback(it) }
        }
        if (tracking) sensorManager.unregisterListener(this)
        abandonNarrationFocus()
        if (::web.isInitialized) {
            web.stopLoading()
            web.destroy()
        }
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }
}