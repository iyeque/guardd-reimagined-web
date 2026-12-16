package dg.enforcement

import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.InetAddress
import java.net.NetworkInterface
import java.util.Collections

class DgEnforcementModule : Module() {
    private val main = Handler(Looper.getMainLooper())
    private var lastConsentError: String? = null

    override fun definition() = ModuleDefinition {
        Name("DgEnforcement")

        AsyncFunction("hasVpnConsent") {
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            VpnService.prepare(ctx) == null
        }

        AsyncFunction("checkVpnConflict") {
            val ctx = appContext.reactContext ?: return@AsyncFunction ""
            // Check for an active third-party VPN interface.
            try {
                val interfaces = Collections.list(NetworkInterface.getNetworkInterfaces())
                for (ni in interfaces) {
                    val name = ni.name.lowercase()
                    // Skip loopback and the kernel tunnel pseudo-interfaces
                    // (e.g. tunl0) that are always present and are not VPNs.
                    if (name == "lo" || name == "tunl0" || name == "ip6tnl0" || name == "sit0") continue
                    val looksLikeVpn = name.startsWith("tun") || name.startsWith("ppp") ||
                        name.contains("vpn") || name.contains("ipsec")
                    if (looksLikeVpn && ni.isUp) {
                        return@AsyncFunction "Another VPN is active. Please disconnect it first."
                    }
                }
            } catch (_: Exception) {
                // Ignore - can't detect VPN, proceed anyway
            }
            ""
        }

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

        AsyncFunction("lastConsentError") {
            lastConsentError
        }

        AsyncFunction("openVpnSettings") {
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            launchOnMain(Intent(android.provider.Settings.ACTION_VPN_SETTINGS))
            true
        }

        AsyncFunction("openAccessibilitySettings") {
            val ctx = appContext.reactContext ?: return@AsyncFunction false
            launchOnMain(Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS))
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

    private fun resolveIps(domains: List<String>): List<String> {
        val ips = LinkedHashSet<String>()
        domains.forEach { raw ->
            val domain = raw.trim().lowercase().removePrefix("www.")
            if (domain.isEmpty()) return@forEach
            try {
                InetAddress.getAllByName(domain).forEach { addr ->
                    val host = addr.hostAddress
                    if (host != null && host.contains('.') && !host.contains(':')) ips.add(host)
                }
            } catch (_: Exception) { }
        }
        return ips.toList()
    }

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
