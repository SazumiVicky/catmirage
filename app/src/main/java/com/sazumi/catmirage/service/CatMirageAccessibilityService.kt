package com.sazumi.catmirage.service

import android.accessibilityservice.AccessibilityService
import android.graphics.Bitmap
import android.graphics.Rect
import android.os.Build
import android.view.Display
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.sazumi.catmirage.model.NodeSource
import com.sazumi.catmirage.model.RawTextNode
import com.sazumi.catmirage.state.MirageSessionStore

class CatMirageAccessibilityService : AccessibilityService() {

    @Volatile
    var lastTargetPackage: String = ""
        private set

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        MirageSessionStore.setRuntimeFlags()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (pkg.isNotBlank() && pkg != packageName && pkg != "com.android.systemui") {
            lastTargetPackage = pkg
        }
    }

    override fun onInterrupt() {
    }

    override fun onDestroy() {
        if (instance === this) {
            instance = null
        }
        MirageSessionStore.setRuntimeFlags()
        super.onDestroy()
    }

    fun snapshotVisibleNodes(displayWidth: Int, displayHeight: Int): Pair<String, List<RawTextNode>> {
        val collected = ArrayList<RawTextNode>(96)
        var detectedPackage = lastTargetPackage
        val seenRoots = HashSet<Int>()

        val windowList = try {
            windows
        } catch (_: Exception) {
            null
        }

        if (!windowList.isNullOrEmpty()) {
            for (win in windowList) {
                val root = try {
                    win.root
                } catch (_: Exception) {
                    null
                } ?: continue
                val rootPkg = root.packageName?.toString() ?: ""
                if (rootPkg == packageName) continue
                if (rootPkg.isNotBlank() && rootPkg != "com.android.systemui") {
                    detectedPackage = rootPkg
                }
                if (seenRoots.add(System.identityHashCode(root))) {
                    traverseNode(root, rootPkg, displayWidth, displayHeight, 0, collected)
                }
            }
        }

        if (collected.isEmpty()) {
            val activeRoot = try {
                rootInActiveWindow
            } catch (_: Exception) {
                null
            }
            if (activeRoot != null) {
                val rootPkg = activeRoot.packageName?.toString() ?: ""
                if (rootPkg != packageName) {
                    if (rootPkg.isNotBlank()) detectedPackage = rootPkg
                    traverseNode(activeRoot, rootPkg, displayWidth, displayHeight, 0, collected)
                }
            }
        }

        return detectedPackage.ifBlank { "android.system" } to collected
    }

    fun captureScreenshotApi30(onResult: (Bitmap?) -> Unit) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            onResult(null)
            return
        }
        try {
            takeScreenshot(
                Display.DEFAULT_DISPLAY,
                mainExecutor,
                object : TakeScreenshotCallback {
                    override fun onSuccess(screenshot: ScreenshotResult) {
                        val buffer = screenshot.hardwareBuffer
                        val copy = try {
                            val wrapped = Bitmap.wrapHardwareBuffer(buffer, screenshot.colorSpace)
                            val converted = wrapped?.copy(Bitmap.Config.ARGB_8888, false)
                            wrapped?.recycle()
                            converted
                        } catch (_: Exception) {
                            null
                        } finally {
                            buffer.close()
                        }
                        onResult(copy)
                    }

                    override fun onFailure(errorCode: Int) {
                        onResult(null)
                    }
                }
            )
        } catch (_: Exception) {
            onResult(null)
        }
    }

    private fun traverseNode(
        node: AccessibilityNodeInfo,
        pkg: String,
        maxW: Int,
        maxH: Int,
        depth: Int,
        out: MutableList<RawTextNode>
    ) {
        if (depth > 38 || out.size >= 450) return
        if (!node.isVisibleToUser) return

        val rect = Rect()
        node.getBoundsInScreen(rect)
        val clippedLeft = rect.left.coerceIn(0, maxW)
        val clippedTop = rect.top.coerceIn(0, maxH)
        val clippedRight = rect.right.coerceIn(0, maxW)
        val clippedBottom = rect.bottom.coerceIn(0, maxH)
        val visibleArea = (clippedRight - clippedLeft) > 6 && (clippedBottom - clippedTop) > 6

        if (visibleArea) {
            val rawText = node.text?.toString()?.trim()
            val descText = if (rawText.isNullOrEmpty() && node.childCount == 0) {
                node.contentDescription?.toString()?.trim()
            } else {
                null
            }
            val chosen = rawText?.takeIf { it.isNotEmpty() } ?: descText?.takeIf { it.isNotEmpty() }
            if (chosen != null && chosen.length <= 240) {
                out.add(
                    RawTextNode(
                        text = chosen,
                        left = clippedLeft,
                        top = clippedTop,
                        right = clippedRight,
                        bottom = clippedBottom,
                        source = NodeSource.A11Y,
                        viewId = node.viewIdResourceName,
                        className = node.className?.toString(),
                        packageName = node.packageName?.toString() ?: pkg
                    )
                )
            }
        }

        val count = node.childCount
        for (i in 0 until count) {
            val child = node.getChild(i) ?: continue
            traverseNode(child, pkg, maxW, maxH, depth + 1, out)
        }
    }

    companion object {
        @Volatile
        var instance: CatMirageAccessibilityService? = null
            private set

        fun isConnected(): Boolean = instance != null
    }
}
