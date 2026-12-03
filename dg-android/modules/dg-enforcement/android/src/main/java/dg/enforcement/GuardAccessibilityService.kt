package dg.enforcement

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent

/**
 * Accessibility guard: opens the app UI when a blocked app becomes the
 * foreground window. Spike: the blocked-app list is read from prefs and
 * `isBlockedApp` returns true only for packages in that list.
 *
 * Does NOT read screen content.
 */
class GuardAccessibilityService : AccessibilityService() {
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        if (!GuardPrefs.blockedApps(this).contains(pkg)) return
        runCatching {
            startActivity(
                Intent(this, MainGateActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            )
        }
    }

    override fun onInterrupt() {}
}