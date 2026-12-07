package dg.enforcement

import android.content.Intent
import android.net.VpnService
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.InetAddress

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
        // again after it. Resolves the domain list to IPs and routes only those.
        AsyncFunction("startBlocking") { domains: List<String> ->
            val ctx = appContext.reactContext ?: return@AsyncFunction false

            val pending = VpnService.prepare(ctx)
            if (pending != null) {
                launchOnMain(pending)
                return@AsyncFunction false
            }

            val ips = resolveIps(domains)
            if (ips.isEmpty()) {
                throw Exception("Could not resolve any blocked domain. Check the list and your connection.")
            }

            VpnRunner.clearError(ctx)
            VpnRunner.start(ctx, ips)
            GuardForegroundService.start(ctx)
            true
        }

        AsyncFunction("lastError") {
            val ctx = appContext.reactContext ?: return@AsyncFunction null
            VpnRunner.lastError(ctx) ?: lastConsentError
        }

        // Consent-specific error only (not tunnel errors), so the UI can show
        // why the permission prompt did not appear.
        AsyncFunction("lastConsentError") {
            lastConsentError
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
    }

    /**
     * Resolves a list of domains to IPv4 addresses. Returns an empty list if
     * none resolve (the caller reports that rather than blackholing the network).
     */
    private fun resolveIps(domains: List<String>): List<String> {
        val ips = LinkedHashSet<String>()
        domains.forEach { raw ->
            val domain = raw.trim().lowercase().removePrefix("www.")
            if (domain.isEmpty()) return@forEach
            try {
                InetAddress.getAllByName(domain).forEach { addr ->
                    val host = addr.hostAddress
                    // IPv4 only for this spike (contains dots, no colons).
                    if (host != null && host.contains('.') && !host.contains(':')) ips.add(host)
                }
            } catch (_: Exception) {
                // Unresolvable: skip so one bad entry doesn't block everything.
            }
        }
        return ips.toList()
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
                    val ctx = appContext.reactContext
                    if (ctx == null) {
                        lastConsentError = "No app context available to show the VPN prompt"
                    } else {
                        ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    }
                }
            } catch (e: Exception) {
                lastConsentError = "${e.javaClass.simpleName}: ${e.message}"
            }
        }
    }
}
