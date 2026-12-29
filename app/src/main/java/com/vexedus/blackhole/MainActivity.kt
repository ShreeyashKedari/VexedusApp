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
    private var filteredYaw = 0f
    private var filteredPitch = 0f
    private lateinit var vrButton: Button
    private lateinit var audioButton: Button
    private var audioEnabled = false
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
        glView.setPreserveEGLContextOnPause(true)
        glView.setEGLConfigChooser(8, 8, 8, 8, 16, 0)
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
        audioButton = makeButton("AUDIO: OFF") { toggleAudio() }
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
        if (audioEnabled) {
            try { ambience = AmbientAudio().also { it.start() } }
            catch (e: Exception) {
                audioEnabled = false
                audioButton.text = "AUDIO: OFF"
                ambience = null
                android.util.Log.e("VEXEDUS", "Audio initialization failed", e)
            }
        } else { ambience?.stop(); ambience = null }
    }
    private fun toggleVr() {
        vrMode = !vrMode; baseYaw = Float.NaN; renderer.setPhoneVr(vrMode)
        vrButton.text = if (vrMode) "PHONE VR: ON · EXIT" else "PHONE VR: OFF"
        lessonText.visibility = if (vrMode) View.GONE else View.VISIBLE
    }
    override fun onResume() {
        super.onResume(); hideSystemUi(); glView.onResume()
        rotationSensor?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) }
        if (audioEnabled && ambience == null) {
            try { ambience = AmbientAudio().also { it.start() } }
            catch (e: Exception) {
                audioEnabled = false
                if (::audioButton.isInitialized) audioButton.text = "AUDIO: OFF"
                android.util.Log.e("VEXEDUS", "Audio resume failed", e)
            }
        }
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
        val targetYaw = wrapAngle(yaw - baseYaw)
        val targetPitch = (pitch - basePitch).coerceIn(-1.1f, 1.1f)
        filteredYaw += wrapAngle(targetYaw - filteredYaw) * 0.22f
        filteredPitch += (targetPitch - filteredPitch) * 0.22f
        renderer.setHeadRotation(filteredYaw, filteredPitch)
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
        program = try {
            linkProgram(VERTEX, FRAGMENT)
        } catch (e: Exception) {
            android.util.Log.e("VEXEDUS", "Main shader failed; using compatibility fallback", e)
            try { linkProgram(VERTEX, FALLBACK_FRAGMENT) } catch (fallback: Exception) {
                android.util.Log.e("VEXEDUS", "Fallback shader failed", fallback)
                0
            }
        }
        aPosition = if (program != 0) GLES30.glGetAttribLocation(program, "aPosition") else -1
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
        GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT)
        if (program == 0 || aPosition < 0) return
        GLES30.glUseProgram(program)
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
        private const val FALLBACK_FRAGMENT = """
            #version 300 es
            precision mediump float;
            out vec4 fragColor;
            uniform vec2 uResolution;
            void main() {
                vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
                float r = length(p);
                float disk = exp(-pow((p.y + 0.04 * sin(p.x * 8.0)) / 0.035, 2.0)) *
                             smoothstep(0.55, 0.25, abs(p.x));
                float ring = exp(-pow((r - 0.24) / 0.018, 2.0));
                float hole = 1.0 - smoothstep(0.235, 0.25, r);
                vec3 c = vec3(0.004, 0.008, 0.02);
                c += disk * vec3(1.0, 0.28, 0.055);
                c += ring * vec3(0.95, 0.68, 0.32);
                c *= 1.0 - hole;
                fragColor = vec4(c, 1.0);
            }
        """
        private const val FRAGMENT = """
            #version 300 es
            precision highp float;
            out vec4 fragColor;
            uniform vec2 uResolution;
            uniform float uTime;
            uniform float uYaw;
            uniform float uPitch;
            uniform float uEye;

            float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
            float noise(vec3 x){
              vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
              return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                         mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
            }
            vec3 sky(vec3 d){
              float n=noise(d*18.0)+.48*noise(d*43.0)+.2*noise(d*91.0);
              float cloud=smoothstep(.72,1.32,n);
              vec3 nebula=mix(vec3(.006,.012,.035),vec3(.12,.055,.20),cloud);
              nebula+=vec3(.015,.045,.11)*smoothstep(.82,1.28,noise(d*31.0+vec3(3.1,8.2,1.7)));
              vec3 cell=floor(d*vec3(310.0,210.0,310.0));
              float h=hash(cell);
              float star=pow(max(h-.992,0.0)*125.0,3.0);
              float warm=hash(cell+7.3);
              return nebula+star*mix(vec3(.48,.67,1.0),vec3(1.0,.72,.43),warm);
            }
            mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
            mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
            vec3 diskEmission(vec3 p, vec3 ray){
              float r=length(p.xz);
              float radial=smoothstep(1.08,1.32,r)*(1.0-smoothstep(3.35,3.75,r));
              float turbulence=.68+.32*noise(vec3(p.xz*5.2,uTime*.10));
              float hot=pow(clamp(1.35/(r+.22),0.0,1.0),1.45);
              float angle=atan(p.z,p.x);
              float doppler=clamp(.48+1.05*cos(angle-.55),.22,1.7);
              vec3 color=mix(vec3(1.0,.16,.025),vec3(1.0,.83,.53),smoothstep(.2,.9,hot));
              color=mix(color,vec3(.50,.68,1.0),smoothstep(.6,1.0,hot)*.20);
              float filament=.72+.28*sin(angle*34.0-r*16.0-uTime*.9+noise(vec3(p.xz*11.0,0.0))*3.0);
              return color*radial*turbulence*filament*doppler*(.55+hot*2.6);
            }
            void main(){
              vec2 q=(gl_FragCoord.xy-.5*uResolution)/uResolution.y;
              vec3 ro=vec3(0.0,0.12,6.8);
              vec3 rd=normalize(vec3(q.x*1.18,q.y*1.18,-1.75));
              rd=rotY(uYaw+uEye*.018)*rotX(-uPitch)*rd;
              // Keep the camera origin fixed; rotate only its viewing direction for 3DoF head tracking.
              // 3D closest-approach lensing: bend the outgoing ray by the
              // Schwarzschild weak-field deflection, then intersect the scene.
              float tClosest=max(0.0,-dot(ro,rd));
              vec3 closest=ro+rd*tClosest;
              float impact=max(length(closest),.001);
              vec3 toward=-normalize(closest);
              float deflection=clamp(2.0/impact,0.0,1.15);
              vec3 bent=normalize(rd*cos(deflection)+toward*sin(deflection));
              // Event horizon sphere intersection and photon-sphere glow.
              float b=length(cross(ro,rd));
              float shadow=1.0-smoothstep(1.00,1.055,b);
              vec3 col=sky(bent);
              // Tilted 3D accretion disk: ray/plane intersection.
              vec3 normal=normalize(vec3(.10,.91,.40));
              float denom=dot(rd,normal);
              if(abs(denom)>.0005){
                float t=-dot(ro,normal)/denom;
                if(t>0.0){
                  vec3 hit=ro+rd*t;
                  col+=diskEmission(hit,rd);
                }
              }
              // Lensed upper/lower disk images and a narrow photon ring.
              float ring=exp(-pow((b-1.50)/.055,2.0));
              col+=vec3(1.0,.70,.34)*ring*1.8;
              col+=vec3(.13,.30,.72)*exp(-pow((b-1.78)/.30,2.0))*.24;
              // A second, faint disk image is visible around the shadow edge.
              float secondary=exp(-pow((b-1.68)/.12,2.0));
              col+=vec3(1.0,.31,.08)*secondary*.16;
              col=mix(col,vec3(.00002,.00001,.00004),shadow);
              float vignette=1.0-.22*smoothstep(.48,1.15,length(q));
              col*=vignette;
              col=col/(1.0+col);
              col=pow(max(col,vec3(0.0)),vec3(.88));
              fragColor=vec4(col,1.0);
            }
        """"
    }
}
