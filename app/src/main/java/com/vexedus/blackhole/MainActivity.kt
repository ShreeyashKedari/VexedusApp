package com.vexedus.blackhole

import android.app.Activity
import android.opengl.GLES30
import android.opengl.GLSurfaceView
import android.os.Bundle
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
    private lateinit var vrButton: Button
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
        actions.addView(prev); actions.addView(next); actions.addView(vrButton)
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
    private fun toggleVr() {
        vrMode = !vrMode; baseYaw = Float.NaN; renderer.setPhoneVr(vrMode)
        vrButton.text = if (vrMode) "PHONE VR: ON · EXIT" else "PHONE VR: OFF"
        lessonText.visibility = if (vrMode) View.GONE else View.VISIBLE
    }
    override fun onResume() {
        super.onResume(); hideSystemUi(); glView.onResume()
        rotationSensor?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) }
    }
    override fun onPause() { sensorManager.unregisterListener(this); glView.onPause(); super.onPause() }
    override fun onSensorChanged(event: SensorEvent) {
        if (!vrMode || event.sensor.type != Sensor.TYPE_ROTATION_VECTOR) return
        val matrix = FloatArray(9); SensorManager.getRotationMatrixFromVector(matrix, event.values)
        val remapped = FloatArray(9); val rotation = windowManager.defaultDisplay.rotation
        val xAxis = if (rotation == 1 || rotation == 3) SensorManager.AXIS_Y else SensorManager.AXIS_X
        val yAxis = if (rotation == 1 || rotation == 3) SensorManager.AXIS_MINUS_X else SensorManager.AXIS_Y
        SensorManager.remapCoordinateSystem(matrix, xAxis, yAxis, remapped)
        val angles = FloatArray(3); SensorManager.getOrientation(remapped, angles)
        val yaw = angles[0]; val pitch = angles[1]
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
            precision highp float;
            out vec4 fragColor;
            uniform vec2 uResolution;
            uniform float uTime;
            uniform float uYaw;
            uniform float uPitch;
            uniform float uEye;
            const float PI=3.14159265359;
            float hash21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
            float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y); }
            float fbm(vec2 p){ float v=0.0,a=.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.03;a*=.5;} return v; }
            float accel(float u){ return -u+3.0*u*u; }
            vec2 deriv(float u,float v){ return vec2(v,accel(u)); }
            vec2 rk4(vec2 y,float h){ vec2 k1=deriv(y.x,y.y); vec2 k2=deriv(y.x+.5*h*k1.x,y.y+.5*h*k1.y); vec2 k3=deriv(y.x+.5*h*k2.x,y.y+.5*h*k2.y); vec2 k4=deriv(y.x+h*k3.x,y.y+h*k3.y); return y+(h/6.0)*(k1+2.0*k2+2.0*k3+k4); }
            vec3 blackbody(float temp){
              temp=clamp(temp,0.0,1.0);
              vec3 cool=vec3(.20,.34,1.0), mid=vec3(1.0,.24,.035), hot=vec3(1.0,.91,.72), white=vec3(1.0,.99,.96);
              return temp<.48?mix(cool,mid,temp/.48):temp<.83?mix(mid,hot,(temp-.48)/.35):mix(hot,white,(temp-.83)/.17);
            }
            vec3 stars(vec2 uv){
              vec2 q=uv*vec2(240.0,150.0); vec2 id=floor(q), f=fract(q)-.5; float h=hash21(id);
              float d=length(f-(vec2(hash21(id+7.1),hash21(id+3.7))-.5)*.55);
              float star=(1.0-smoothstep(.012,.055,d))*step(.992,h);
              float tw=.75+.25*sin(uTime*(1.0+hash21(id+2.0)*3.0)+h*20.0);
              vec3 tint=mix(vec3(.48,.65,1.0),vec3(1.0,.72,.48),hash21(id+4.0));
              return tint*star*tw*(.4+hash21(id+9.0)*2.4);
            }
            void main(){
              vec2 q=(gl_FragCoord.xy/uResolution-.5)*2.0;
              q.x*=uResolution.x/uResolution.y; q.x+=uYaw*.52 + uEye*.003; q.y-=uPitch*.52;
              const float D=30.0; float fov=0.39; vec2 image=q*fov; float b=length(image)*D;
              float u=1.0/D;
              float radicand=max(0.0000001,1.0/(b*b+0.0001)-u*u+2.0*u*u*u);
              float v=-sqrt(radicand); float phi=0.0;
              bool turned=false, captured=false;
              float diskGlow=0.0; vec3 diskColor=vec3(0.0); float inclination=1.12;
              const float h=.022;
              for(int i=0;i<170;i++){
                vec2 old=vec2(u,v); float oldPhi=phi; vec2 nxt=rk4(old,h); u=nxt.x; v=nxt.y; phi+=h;
                if(u>0.5){captured=true;break;}
                if(v>0.0) turned=true;
                bool crossNear=(oldPhi<inclination && phi>=inclination);
                bool crossFar=(oldPhi<PI-inclination && phi>=PI-inclination);
                if((crossNear||crossFar) && u>1.0/30.0 && u<1.0/6.0){
                  float r=1.0/max(u,.0001);
                  float temp=pow(6.0/r,0.75)*pow(max(.015,1.0-sqrt(6.0/r)),.25)*1.65;
                  float orbital=sqrt(1.0/r);
                  float doppler=pow(1.0+0.72*orbital*(crossNear?1.0:-1.0),3.0);
                  float emiss=clamp(temp,0.0,1.25);
                  float turbulence=.78+.22*fbm(vec2(phi*19.0-uTime*.22,r*.75+uTime*.11));
                  diskGlow+=doppler*turbulence*(.13+1.2*emiss);
                  diskColor+=blackbody(emiss)*doppler*turbulence*(.10+.75*emiss);
                }
                if(turned && u<.0008) break;
                if(phi>3.6 && turned) break;
              }
              float critical=5.1961524;
              float photonRing=exp(-pow((b-critical)/.075,2.0));
              float halo=exp(-pow((b-critical)/1.05,2.0));
              float bgAngle=atan(b,D)+phi;
              vec2 bgUv=vec2(atan(image.y,image.x)/PI + bgAngle*.36, bgAngle*.42 + image.y*.08);
              vec3 background=vec3(.0015,.0025,.008)+stars(bgUv+vec2(.002*uTime,.0));
              float neb=fbm(bgUv*5.0+vec2(0.0,uTime*.006));
              background+=vec3(.012,.022,.065)*smoothstep(.48,.82,neb);
              if(captured) background=vec3(0.0);
              vec3 col=background;
              col+=diskColor*(1.0+diskGlow*.22);
              col+=vec3(1.0,.78,.53)*photonRing*(.75+.18*sin(uTime*1.4+b*3.0));
              col+=vec3(.12,.30,.72)*halo*.18;
              float redshift=clamp(1.0-1.8/max(b,5.3),.55,1.0); col*=redshift;
              col=col/(1.0+col); col=pow(max(col,vec3(0.0)),vec3(.88));
              col=mix(col,col*vec3(1.08,.98,.91),.28);
              float vignette=1.0-.22*smoothstep(.45,1.45,length(q)); col*=vignette;
              fragColor=vec4(col,1.0);
            }
        """
    }
}
