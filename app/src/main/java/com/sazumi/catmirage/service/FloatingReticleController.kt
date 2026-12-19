package com.sazumi.catmirage.service

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.GestureDetector
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.ImageView
import kotlin.math.abs

class FloatingReticleController(
    private val context: Context,
    private val onFreezeTap: () -> Unit,
    private val onHubLongPress: () -> Unit,
    private val onExitMirageLock: () -> Unit
) {

    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val mainHandler = Handler(Looper.getMainLooper())
    private var reticleView: SazumiCatPillView? = null
    private var reticleParams: WindowManager.LayoutParams? = null
    private var lockOverlayView: ImageView? = null
    private var nudgeView: View? = null
    private var savedPillX: Int? = null
    private var savedPillY: Int? = null
    private val removeNudgeRunnable = Runnable {
        nudgeView?.let { v ->
            try {
                windowManager.removeViewImmediate(v)
            } catch (_: Exception) {
            }
        }
        nudgeView = null
    }

    fun showReticle(): Boolean {
        if (!Settings.canDrawOverlays(context)) return false
        if (reticleView != null) {
            reticleView?.visibility = View.VISIBLE
            return true
        }

        val density = context.resources.displayMetrics.density
        val pillW = (66f * density).toInt()
        val pillH = (36f * density).toInt()
        val displayW = screenWidthPx()
        val displayH = screenHeightPx()

        val params = WindowManager.LayoutParams(
            pillW,
            pillH,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = savedPillX ?: (displayW - pillW - (12f * density).toInt())
            y = savedPillY ?: (displayH * 0.42f).toInt()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        val view = SazumiCatPillView(context)
        attachDragAndTapHandler(view, params, pillW, pillH, density)

        try {
            windowManager.addView(view, params)
            reticleView = view
            reticleParams = params
            return true
        } catch (_: Exception) {
            return false
        }
    }

    fun setReticleVisibility(visible: Boolean) {
        mainHandler.post {
            if (visible) {
                showReticle()
            } else {
                reticleParams?.let { p ->
                    savedPillX = p.x
                    savedPillY = p.y
                }
                reticleView?.let { view ->
                    try {
                        windowManager.removeViewImmediate(view)
                    } catch (_: Exception) {
                    }
                }
                reticleView = null
                reticleParams = null
            }
        }
    }

    fun pulseCompositorNudge() {
        mainHandler.post {
            if (!Settings.canDrawOverlays(context)) return@post
            mainHandler.removeCallbacks(removeNudgeRunnable)
            try {
                if (nudgeView == null) {
                    val v = View(context).apply {
                        setBackgroundColor(Color.argb(1, 0, 0, 0))
                    }
                    val p = WindowManager.LayoutParams(
                        1,
                        1,
                        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                            WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                            WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                        PixelFormat.TRANSLUCENT
                    ).apply {
                        gravity = Gravity.TOP or Gravity.START
                        x = 0
                        y = 0
                    }
                    windowManager.addView(v, p)
                    nudgeView = v
                } else {
                    val v = nudgeView!!
                    v.setBackgroundColor(
                        if (v.tag == true) Color.argb(1, 0, 0, 0) else Color.argb(2, 1, 1, 1)
                    )
                    v.tag = (v.tag != true)
                    v.invalidate()
                }
                mainHandler.postDelayed(removeNudgeRunnable, 160L)
            } catch (_: Exception) {
            }
        }
    }

    fun hideReticle() {
        mainHandler.post {
            mainHandler.removeCallbacks(removeNudgeRunnable)
            reticleParams?.let { p ->
                savedPillX = p.x
                savedPillY = p.y
            }
            reticleView?.let { view ->
                try {
                    windowManager.removeViewImmediate(view)
                } catch (_: Exception) {
                }
            }
            nudgeView?.let { view ->
                try {
                    windowManager.removeViewImmediate(view)
                } catch (_: Exception) {
                }
            }
            reticleView = null
            reticleParams = null
            nudgeView = null
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    fun showMirageLockOverlay(bitmap: Bitmap): Boolean {
        if (!Settings.canDrawOverlays(context)) return false
        hideMirageLockOverlay()

        val imageView = ImageView(context).apply {
            scaleType = ImageView.ScaleType.FIT_XY
            setImageBitmap(bitmap)
            isClickable = true
        }

        val gestureDetector = GestureDetector(
            context,
            object : GestureDetector.SimpleOnGestureListener() {
                override fun onDoubleTap(e: MotionEvent): Boolean {
                    imageView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    onExitMirageLock()
                    return true
                }

                override fun onLongPress(e: MotionEvent) {
                    imageView.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                    onExitMirageLock()
                }
            }
        )

        imageView.setOnTouchListener { _, event ->
            gestureDetector.onTouchEvent(event)
            true
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        try {
            windowManager.addView(imageView, params)
            lockOverlayView = imageView
            setReticleVisibility(false)
            return true
        } catch (_: Exception) {
            return false
        }
    }

    fun hideMirageLockOverlay() {
        mainHandler.post {
            lockOverlayView?.let { view ->
                try {
                    windowManager.removeViewImmediate(view)
                } catch (_: Exception) {
                }
            }
            lockOverlayView = null
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun attachDragAndTapHandler(
        view: SazumiCatPillView,
        params: WindowManager.LayoutParams,
        pillW: Int,
        pillH: Int,
        density: Float
    ) {
        var initialX = 0
        var initialY = 0
        var downRawX = 0f
        var downRawY = 0f
        var moved = false
        var longPressed = false
        val slopPx = 10f * density
        val marginPx = (10f * density).toInt()

        val longPressRunnable = Runnable {
            if (!moved) {
                longPressed = true
                view.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                onHubLongPress()
            }
        }

        view.setOnTouchListener { _, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    downRawX = event.rawX
                    downRawY = event.rawY
                    moved = false
                    longPressed = false
                    view.setPressedState(true)
                    mainHandler.postDelayed(longPressRunnable, 1200L)
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - downRawX
                    val dy = event.rawY - downRawY
                    if (!moved && (abs(dx) > slopPx || abs(dy) > slopPx)) {
                        moved = true
                        mainHandler.removeCallbacks(longPressRunnable)
                    }
                    if (moved) {
                        val maxX = (screenWidthPx() - pillW).coerceAtLeast(0)
                        val maxY = (screenHeightPx() - pillH).coerceAtLeast(0)
                        params.x = (initialX + dx.toInt()).coerceIn(0, maxX)
                        params.y = (initialY + dy.toInt()).coerceIn(0, maxY)
                        try {
                            windowManager.updateViewLayout(view, params)
                        } catch (_: Exception) {
                        }
                    }
                    true
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    mainHandler.removeCallbacks(longPressRunnable)
                    view.setPressedState(false)
                    if (moved) {
                        val width = screenWidthPx()
                        val targetX = if (params.x + pillW / 2 < width / 2) {
                            marginPx
                        } else {
                            (width - pillW - marginPx).coerceAtLeast(marginPx)
                        }
                        snapHorizontal(view, params, params.x, targetX)
                    } else if (!longPressed && event.actionMasked == MotionEvent.ACTION_UP) {
                        view.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                        onFreezeTap()
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun snapHorizontal(
        view: View,
        params: WindowManager.LayoutParams,
        fromX: Int,
        toX: Int
    ) {
        ValueAnimator.ofInt(fromX, toX).apply {
            duration = 210L
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                params.x = anim.animatedValue as Int
                try {
                    windowManager.updateViewLayout(view, params)
                } catch (_: Exception) {
                }
            }
            start()
        }
    }

    private fun screenWidthPx(): Int {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            windowManager.maximumWindowMetrics.bounds.width()
        } else {
            context.resources.displayMetrics.widthPixels
        }
    }

    private fun screenHeightPx(): Int {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            windowManager.maximumWindowMetrics.bounds.height()
        } else {
            context.resources.displayMetrics.heightPixels
        }
    }

    private class SazumiCatPillView(context: Context) : View(context) {

        private val density = context.resources.displayMetrics.density
        private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.argb(214, 20, 20, 23)
        }
        private val highlightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
        }
        private val rimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = density * 1.1f
        }
        private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(245, 246, 250)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            textSize = 13.5f * density
            letterSpacing = 0.04f
        }
        private val squarePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.WHITE
        }
        private val boundsRect = RectF()
        private val textBounds = Rect()
        private var pressed = false

        fun setPressedState(isPressed: Boolean) {
            pressed = isPressed
            animate()
                .scaleX(if (isPressed) 0.92f else 1f)
                .scaleY(if (isPressed) 0.92f else 1f)
                .setDuration(110L)
                .start()
            invalidate()
        }

        override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
            super.onSizeChanged(w, h, oldw, oldh)
            val inset = rimPaint.strokeWidth
            boundsRect.set(inset, inset, w - inset, h - inset)
            highlightPaint.shader = LinearGradient(
                0f, 0f, 0f, h * 0.45f,
                Color.argb(26, 255, 255, 255),
                Color.argb(0, 255, 255, 255),
                Shader.TileMode.CLAMP
            )
            rimPaint.shader = LinearGradient(
                0f, 0f, 0f, h * 0.88f,
                intArrayOf(
                    Color.argb(110, 255, 255, 255),
                    Color.argb(42, 255, 255, 255),
                    Color.argb(0, 255, 255, 255)
                ),
                floatArrayOf(0f, 0.22f, 1f),
                Shader.TileMode.CLAMP
            )
        }

        override fun onDraw(canvas: Canvas) {
            val radius = height * 0.5f
            bgPaint.color = if (pressed) Color.argb(236, 32, 32, 38) else Color.argb(208, 20, 20, 23)
            canvas.drawRoundRect(boundsRect, radius, radius, bgPaint)
            canvas.drawRoundRect(boundsRect, radius, radius, highlightPaint)
            canvas.drawRoundRect(boundsRect, radius, radius, rimPaint)

            val label = "CAT"
            textPaint.getTextBounds(label, 0, label.length, textBounds)
            val textW = textPaint.measureText(label)
            val dotSize = 3.6f * density
            val gap = 1.6f * density
            val totalW = textW + gap + dotSize
            val startX = (width - totalW) * 0.5f
            val baselineY = (height + textBounds.height()) * 0.5f - textBounds.bottom * 0.35f

            canvas.drawText(label, startX, baselineY, textPaint)
            val dotLeft = startX + textW + gap
            canvas.drawRect(
                dotLeft,
                baselineY - dotSize,
                dotLeft + dotSize,
                baselineY,
                squarePaint
            )
        }
    }
}
