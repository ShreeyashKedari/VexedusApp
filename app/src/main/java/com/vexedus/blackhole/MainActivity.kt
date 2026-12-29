package com.vexedus.blackhole

import android.app.Activity
import android.opengl.GLES30
import android.opengl.GLSurfaceView
import android.os.Bundle
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.content.Context
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.PI

class MainActivity : Activity(), SensorEventListener {
    private lateinit var glView: GLSurfaceView
    private lateinit var renderer: BlackHoleRenderer
    private lateinit var sensorManager: SensorManager
    private var rotationSensor: Sensor? = null
    private var vrMode = false
    private var baseYaw = Float.NaN
    private var basePitch = 0f
    private val sensorMatrix = FloatArray(9)
    private val remappedMatrix = FloatArray(9)
    private val orientationAngles = FloatArray(3)
    private lateinit var vrButton: Button
    private lateinit var audioButton: Button
    private var audioEnabled = true
    private var ambience: AmbientAudio? = null
    private lateinit var lessonText: TextView
    private var lesson = 0

    private val lessonTitles = arrayOf("THE SHADOW", "EVENT HORIZON", "ACCRETION DISK", "GRAVITATIONAL LENSING", "TIME DILATION", "THE SINGULARITY")
    private val lessonCopy = arrayOf(
        "The dark central silhouette is the black-hole shadow. It is larger than the event horizon because strongly bent light changes which directions can reach a distant observer.",
        "The event horizon is a causal boundary, not a solid surface. Inside it, every future-directed path leads farther inward. The black region is not a textured sphere; it is the absence of escaping light.",
        "Gas orbiting inward forms a hot accretion disk. The inner disk is hotter and brighter. Its approaching side is Doppler-boosted while the receding side is dimmed and redshifted.",
        "Light follows curved paths in curved spacetime. Rays passing close to the hole bend strongly, allowing us to see distorted and sometimes multiple images of the disk.",
        "A clock deeper in a gravitational field is observed to run slower by a distant observer. This is gravitational time dilation, a prediction of general relativity.",
        "Classical relativity predicts a singularity in idealized black-hole solutions. The infinite-density point signals that classical theory is incomplete; quantum gravity is needed for a full account."
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUi()
        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        val root = FrameLayout(this)
        glView = GLSurfaceView(this)
        glView.setEGLContextClientVersion(3)
        renderer = BlackHoleRenderer()
        glView.setRenderer(renderer)
        glView.renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
        root.addView(glView, FrameLayout.LayoutParams(-1, -1))
        val header = TextView(this).apply {
            text = "VEXEDUS  /  DEEP SPACE LAB                                      SAGITTARIUS A*  •  RELATIVISTIC MODEL"
            setTextColor(Color.rgb(173, 211, 235)); textSize = 10f; letterSpacing = .12f
            setPadding(18, 16, 18, 10); setBackgroundColor(Color.argb(65, 2, 5, 13))
        }
        root.addView(header, FrameLayout.LayoutParams(-1, -2, Gravity.TOP))
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(16, 12, 16, 12)
            setBackgroundColor(Color.argb(205, 5, 10, 24))
        }
        lessonText = TextView(this).apply {
            text = "${lessonTitles[0]}\n${lessonCopy[0]}"; setTextColor(Color.WHITE); textSize = 12f
            setLineSpacing(3f, 1.05f)
        }
        panel.addView(lessonText)
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val prev = makeButton("‹ BACK") { setLesson((lesson + 5) % 6) }
        val next = makeButton("NEXT ›") { setLesson((lesson + 1) % 6) }
        vrButton = makeButton("PHONE VR: OFF") { toggleVr() }
        audioButton = makeButton("AUDIO: ON") { toggleAudio() }
        actions.addView(prev); actions.addView(next); actions.addView(vrButton); actions.addView(audioButton)
        panel.addView(actions)
        val p = FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM); p.setMargins(12, 0, 12, 12)
        root.addView(panel, p)
        setContentView(root)
    }

    private fun makeButton(label: String, action: () -> Unit): Button = Button(this).apply {
        text = label; textSize = 9f; setTextColor(Color.rgb(210, 244, 255)); isAllCaps = false
        setBackgroundColor(Color.rgb(19, 43, 65)); setPadding(10, 2, 10, 2)
        setOnClickListener { action() }
    }
    private fun setLesson(index: Int) { lesson = index; lessonText.text = "${lessonTitles[index]}\n${lessonCopy[index]}" }
    private fun toggleAudio() {
        audioEnabled = !audioEnabled
        audioButton.text = if (audioEnabled) "AUDIO: ON" else "AUDIO: OFF"
        if (audioEnabled) { ambience = AmbientAudio().also { it.start() } }
        else { ambience?.stop(); ambience = null }
    }
    private fun toggleVr() {
        vrMode = !vrMode; baseYaw = Float.NaN; renderer.setPhoneVr(vrMode)
        vrButton.text = if (vrMode) "PHONE VR: ON · EXIT" else "PHONE VR: OFF"
        lessonText.visibility = if (vrMode) View.GONE else View.VISIBLE
    }
    override fun onResume() {
        super.onResume(); hideSystemUi(); glView.onResume()
        rotationSensor?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
        if (audioEnabled && ambience == null) ambience = AmbientAudio().also { it.start() }
    }
    override fun onPause() {
        sensorManager.unregisterListener(this)
        ambience?.stop(); ambience = null
        glView.onPause(); super.onPause()
    }
    override fun onSensorChanged(event: SensorEvent) {
        if (!vrMode || event.sensor.type != Sensor.TYPE_ROTATION_VECTOR) return
        SensorManager.getRotationMatrixFromVector(sensorMatrix, event.values)
        val rotation = windowManager.defaultDisplay.rotation
        val xAxis = if (rotation == 1 || rotation == 3) SensorManager.AXIS_Y else SensorManager.AXIS_X
        val yAxis = if (rotation == 1 || rotation == 3) SensorManager.AXIS_MINUS_X else SensorManager.AXIS_Y
        SensorManager.remapCoordinateSystem(sensorMatrix, xAxis, yAxis, remappedMatrix)
        SensorManager.getOrientation(remappedMatrix, orientationAngles)
        val yaw = orientationAngles[0]; val pitch = orientationAngles[1]
        if (baseYaw.isNaN()) { baseYaw = yaw; basePitch = pitch }
        renderer.setHeadRotation(wrapAngle(yaw - baseYaw), (pitch - basePitch).coerceIn(-1.1f, 1.1f))
    }
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    private fun wrapAngle(a: Float): Float { var x = a; while (x > PI.toFloat()) x -= (2*PI).toFloat(); while (x < -PI.toFloat()) x += (2*PI).toFloat(); return x }
    private fun hideSystemUi() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN)
    }
}


private class AmbientAudio {
    @Volatile private var running = false
    private var track: AudioTrack? = null
    private var worker: Thread? = null

    fun start() {
        if (running) return
        val rate = 22050
        val frames = rate
        val pcm = ShortArray(frames * 2)
        var noiseState = 0x13579BDF
        var lowNoise = 0.0
        for (i in 0 until frames) {
            val t = i.toDouble() / rate
            noiseState = noiseState * 1664525 + 1013904223
            val white = ((noiseState ushr 8) / 8388608.0) - 1.0
            lowNoise += (white - lowNoise) * 0.018
            val swell = 0.72 + 0.28 * kotlin.math.sin(2.0 * Math.PI * 0.075 * t)
            val drone = kotlin.math.sin(2.0 * Math.PI * 46.0 * t) * 0.34 +
                kotlin.math.sin(2.0 * Math.PI * 69.0 * t + 0.4) * 0.20 +
                kotlin.math.sin(2.0 * Math.PI * 92.0 * t + 1.1) * 0.10
            val sample = ((drone + lowNoise * 0.16) * swell * 0.055).coerceIn(-0.9, 0.9)
            pcm[i * 2] = (sample * 32767.0 * 0.96).toInt().toShort()
            pcm[i * 2 + 1] = (sample * 32767.0).toInt().toShort()
        }
        val minBytes = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT)
        val audio = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
            .setAudioFormat(AudioFormat.Builder().setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
            .setBufferSizeInBytes(maxOf(minBytes, pcm.size * 2))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        track = audio
        running = true
        audio.play()
        worker = Thread {
            while (running) {
                val written = audio.write(pcm, 0, pcm.size, AudioTrack.WRITE_BLOCKING)
                if (written < 0) break
            }
        }.apply { name = "VEXEDUS-Ambience"; isDaemon = true; start() }
    }

    fun stop() {
        running = false
        try { track?.pause(); track?.flush(); track?.stop() } catch (_: Exception) {}
        try { worker?.join(150) } catch (_: InterruptedException) {}
        try { track?.release() } catch (_: Exception) {}
        track = null; worker = null
    }
}

private class BlackHoleRenderer : GLSurfaceView.Renderer {
    @Volatile private var phoneVr = false
    @Volatile private var yaw = 0f
    @Volatile private var pitch = 0f
    private var program = 0
    private var startNs = 0L
    private var width = 1
    private var height = 1
    private lateinit var vertexBuffer: FloatBuffer
    private var aPosition = 0
    private var uResolution = 0
    private var uTime = 0
    private var uYaw = 0
    private var uPitch = 0
    private var uEye = 0
    fun setPhoneVr(enabled: Boolean) { phoneVr = enabled }
    fun setHeadRotation(y: Float, p: Float) { yaw = y; pitch = p }
    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES30.glClearColor(0f, 0f, 0f, 1f)
        val vertices = floatArrayOf(-1f,-1f, 3f,-1f, -1f,3f)
        vertexBuffer = ByteBuffer.allocateDirect(vertices.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()
        vertexBuffer.put(vertices).position(0)
        program = linkProgram(VERTEX, FRAGMENT)
        aPosition = GLES30.glGetAttribLocation(program, "aPosition")
        uResolution = GLES30.glGetUniformLocation(program, "uResolution")
        uTime = GLES30.glGetUniformLocation(program, "uTime")
        uYaw = GLES30.glGetUniformLocation(program, "uYaw")
        uPitch = GLES30.glGetUniformLocation(program, "uPitch")
        uEye = GLES30.glGetUniformLocation(program, "uEye")
        startNs = System.nanoTime(); GLES30.glDisable(GLES30.GL_DEPTH_TEST)
    }
    override fun onSurfaceChanged(gl: GL10?, w: Int, h: Int) { width = w; height = h; GLES30.glViewport(0,0,w,h) }
    override fun onDrawFrame(gl: GL10?) {
        val t = (System.nanoTime() - startNs) / 1_000_000_000f
        GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT); GLES30.glUseProgram(program)
        GLES30.glEnableVertexAttribArray(aPosition)
        GLES30.glVertexAttribPointer(aPosition, 2, GLES30.GL_FLOAT, false, 0, vertexBuffer)
        GLES30.glUniform1f(uTime, t); GLES30.glUniform1f(uYaw, yaw); GLES30.glUniform1f(uPitch, pitch)
        if (phoneVr) {
            val eyeW = width / 2
            GLES30.glViewport(0, 0, eyeW, height); GLES30.glUniform2f(uResolution, eyeW.toFloat(), height.toFloat()); GLES30.glUniform1f(uEye, -1f); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3)
            GLES30.glViewport(eyeW, 0, width-eyeW, height); GLES30.glUniform2f(uResolution, (width-eyeW).toFloat(), height.toFloat()); GLES30.glUniform1f(uEye, 1f); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3)
        } else {
            GLES30.glViewport(0, 0, width, height); GLES30.glUniform2f(uResolution, width.toFloat(), height.toFloat()); GLES30.glUniform1f(uEye, 0f); GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, 3)
        }
        GLES30.glDisableVertexAttribArray(aPosition)
    }
    private fun linkProgram(vs: String, fs: String): Int {
        fun compile(type: Int, source: String): Int {
            val shader = GLES30.glCreateShader(type); GLES30.glShaderSource(shader, source); GLES30.glCompileShader(shader)
            val ok = IntArray(1); GLES30.glGetShaderiv(shader, GLES30.GL_COMPILE_STATUS, ok, 0)
            if (ok[0] == 0) { val log = GLES30.glGetShaderInfoLog(shader); GLES30.glDeleteShader(shader); throw RuntimeException("Shader compile failed: $log") }
            return shader
        }
        val v = compile(GLES30.GL_VERTEX_SHADER, vs); val f = compile(GLES30.GL_FRAGMENT_SHADER, fs)
        val p = GLES30.glCreateProgram(); GLES30.glAttachShader(p,v); GLES30.glAttachShader(p,f); GLES30.glLinkProgram(p)
        val ok = IntArray(1); GLES30.glGetProgramiv(p,GLES30.GL_LINK_STATUS,ok,0)
        if (ok[0] == 0) throw RuntimeException("Program link failed: ${GLES30.glGetProgramInfoLog(p)}")
        GLES30.glDeleteShader(v); GLES30.glDeleteShader(f); return p
    }
    companion object {
        private const val VERTEX = """
            #version 300 es
            in vec2 aPosition;
            void main(){ gl_Position=vec4(aPosition,0.0,1.0); }
        """
        private const val FRAGMENT = """
            #version 300 es
            precision mediump float;
            out vec4 fragColor;
            uniform vec2 uResolution;
            uniform float uTime;
            uniform float uYaw;
            uniform float uPitch;
            uniform float uEye;
            float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
            float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
            float fbm(vec2 p){float v=.57*noise(p);p*=2.02;v+=.29*noise(p);p*=2.03;v+=.14*noise(p);return v;}
            vec3 stars(vec2 p){
              vec2 g=p*vec2(115.0,78.0),id=floor(g),f=fract(g)-.5;
              float h=hash21(id);vec2 off=vec2(hash21(id+3.1),hash21(id+8.7))-.5;
              float d=length(f-off*.7),core=(1.0-smoothstep(.012,.052,d))*step(.987,h);
              float tw=.78+.22*sin(uTime*(1.0+h*3.0)+h*40.0);
              return mix(vec3(.48,.63,1.0),vec3(1.0,.72,.46),hash21(id+5.4))*core*tw*(.45+hash21(id+9.2)*2.0);
            }
            void main(){
              vec2 uv=gl_FragCoord.xy/uResolution-.5;uv.x*=uResolution.x/uResolution.y;
              uv.x+=uYaw*.34+uEye*.004;uv.y-=uPitch*.34;
              float r=length(uv),safeR=max(r,.025);vec2 dir=uv/safeR;
              // Fast screen-space approximation of gravitational lensing.
              vec2 warped=uv+dir*(.025/(r*r+.045));
              vec2 skyUv=warped*vec2(1.0,.82)+vec2(uTime*.0008,0.0);
              float neb=fbm(skyUv*5.5+vec2(0.0,uTime*.003));
              vec3 col=vec3(.0015,.0028,.009)+vec3(.012,.021,.052)*smoothstep(.43,.79,neb)+stars(skyUv);
              // Inclined, turbulent accretion disk.
              float diskR=length(vec2(uv.x,uv.y/.29));
              float band=smoothstep(.78,.68,diskR)*smoothstep(.25,.34,diskR);
              float inner=smoothstep(.39,.30,diskR),outer=1.0-smoothstep(.68,.82,diskR);
              float turb=.48+.52*fbm(vec2(atan(uv.y,uv.x)*8.0-diskR*19.0-uTime*.16,diskR*23.0+uTime*.08));
              float approach=.52+.48*cos(atan(uv.y,uv.x)-.35);
              float doppler=mix(.42,1.75,pow(clamp(approach,0.0,1.0),2.0));
              float heat=clamp(1.0-(diskR-.30)*1.65,0.0,1.0);
              vec3 diskColor=mix(vec3(1.0,.19,.025),vec3(1.0,.78,.40),heat);
              diskColor=mix(diskColor,vec3(.52,.70,1.0),smoothstep(.56,.32,diskR)*.35);
              col+=diskColor*band*inner*outer*turb*doppler*2.4;
              // Photon ring, gravitational halo and event-horizon shadow.
              col+=vec3(1.0,.72,.39)*exp(-pow((r-.205)/.010,2.0))*1.5;
              col+=vec3(.12,.30,.72)*exp(-pow((r-.235)/.055,2.0))*.22;
              float shadow=1.0-smoothstep(.176,.188,r);
              col=mix(col,vec3(.0001,.0001,.0002),shadow);
              float secondaryR=length(vec2(uv.x,(abs(uv.y)-.22)/.13));
              col+=vec3(1.0,.34,.10)*exp(-pow((secondaryR-.67)/.035,2.0))*smoothstep(.19,.24,r)*.22;
              col*=1.0-.24*smoothstep(.55,1.35,r);
              col=col/(1.0+col);col=pow(max(col,vec3(0.0)),vec3(.88));
              fragColor=vec4(col,1.0);
            }
        """
    }
}
