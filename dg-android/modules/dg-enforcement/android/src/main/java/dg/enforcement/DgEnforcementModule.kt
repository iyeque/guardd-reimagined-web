package dg.enforcement

import android.net.VpnService
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DgEnforcementModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("DgEnforcement")

        AsyncFunction("hasVpnConsent") {
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            VpnService.prepare(ctx) == null
        }

        // Starts the VPN. If the user has not granted VPN consent yet, launch
        // the system consent dialog and return false; call again after it.
        AsyncFunction("startBlocking") { domains: List<String> ->
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            val activity = appContext.currentActivity

            val pending = VpnService.prepare(ctx)
            if (pending != null) {
                if (activity != null) runCatching { pending.send(activity, 0, null) }
                return@AsyncFunction false
            }

            VpnRunner.start(ctx, domains)
            GuardForegroundService.start(ctx)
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
    }
}
