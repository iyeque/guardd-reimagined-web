package dg.enforcement

import android.content.Intent
import android.net.VpnService
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DgEnforcementModule : Module() {
    private val main = Handler(Looper.getMainLooper())
    private var lastConsentError: String? = null

    override fun definition() = ModuleDefinition {
        Name("DgEnforcement")

        AsyncFunction("hasVpnConsent") {
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            VpnService.prepare(ctx) == null
        }

        // Starts the VPN. If the user has not granted VPN consent yet, launch
        // the system consent dialog (on the main thread) and return false; call
        // again after it. Returns false + sets lastConsentError on failure.
        AsyncFunction("startBlocking") { domains: List<String> ->
            val ctx = appContext.reactContext ?: return@AsyncFunction false

            val pending = VpnService.prepare(ctx)
            if (pending != null) {
                launchOnMain(pending)
                return@AsyncFunction false
            }

            VpnRunner.start(ctx, domains)
            GuardForegroundService.start(ctx)
            true
        }

        // Fallback: open the system VPN settings so the user can enable a VPN
        // manually if the consent dialog could not be shown.
        AsyncFunction("openVpnSettings") {
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            launchOnMain(Intent(android.provider.Settings.ACTION_VPN_SETTINGS))
            true
        }

        AsyncFunction("stopBlocking") {
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            VpnRunner.stop(ctx)
            GuardForegroundService.stop(ctx)
            true
        }

        AsyncFunction("setBlockedApps") { apps: List<String> ->
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            GuardPrefs.setBlockedApps(ctx, apps)
            true
        }

        AsyncFunction("lastConsentError") {
            lastConsentError
        }
    }

    /**
     * AsyncFunctions run off the main thread, but activity launches must happen
     * on the main thread or they silently fail. Post to the main thread and
     * record any failure so the JS layer can show a real message.
     */
    private fun launchOnMain(intent: Intent) {
        main.post {
            try {
                val activity = appContext.currentActivity
                if (activity != null) {
                    activity.startActivity(intent)
                } else {
                    val ctx = appContext.reactContext ?: return@post
                    ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            } catch (e: Exception) {
                lastConsentError = e.message
            }
        }
    }
}
