package dg.enforcement

import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import java.io.FileInputStream

/**
 * VPN spike.
 *
 * Routes ONLY the resolved IPs of the blocked domains (/32 each) through the
 * TUN and drops them. Every other destination is not captured by the VPN, so
 * the rest of the phone keeps working normally while the blocked domains are
 * unreachable.
 *
 * Limitation (spike): IPv4, resolved at start time — misses CDN rotation and
 * does not cover IPv6. Next step is a real forwarder or DNS-level blocking for
 * domain-accurate enforcement.
 */
class VpnRunner : VpnService() {
    private var tun: ParcelFileDescriptor? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        val ips = loadBlockedIps()
        if (ips.isEmpty()) {
            setError("No blocked addresses could be resolved. Check the list and your connection.")
            stopSelf()
            return START_NOT_STICKY
        }
        val fd = buildTun(ips)
        if (fd == null) {
            setError("Could not start the VPN tunnel. Please try again.")
            stopSelf()
            return START_NOT_STICKY
        }
        tun = fd
        // Only blocked-IP traffic enters the TUN; drop it. Everything else is
        // not captured and keeps working normally.
        Thread { drain(fd) }.start()
        clearError()
        return START_STICKY
    }

    override fun onRevoke() {
        try { tun?.close() } catch (_: Exception) { }
        stopSelf()
    }

    override fun onDestroy() {
        try { tun?.close() } catch (_: Exception) { }
        super.onDestroy()
    }

    private fun buildTun(ips: List<String>): ParcelFileDescriptor? = try {
        val builder = Builder()
            .setSession("digital-guardian")
            .setMtu(1500)
            .addAddress("10.8.0.1", 32)
        ips.forEach { ip -> builder.addRoute(ip, 32) }
        builder.establish()
    } catch (e: Exception) {
        null
    }

    private fun drain(fd: ParcelFileDescriptor) {
        val input = FileInputStream(fd.fileDescriptor)
        val buf = ByteArray(65536)
        try {
            while (true) {
                val len = try { input.read(buf) } catch (e: Exception) { break }
                if (len <= 0) break
                // Dropped by design: only blocked destinations are routed here.
            }
        } catch (_: Exception) {
        }
    }

    private fun loadBlockedIps(): List<String> = blockedIps(this)

    private fun setError(msg: String) {
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_ERROR, msg).apply()
    }

    private fun clearError() {
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove(KEY_ERROR).apply()
    }

    companion object {
        private const val PREFS = "dg_prefs"
        private const val KEY_IPS = "blocked_ips"
        private const val KEY_ERROR = "last_error"
        private const val KEY_ENABLED = "enabled"
        const val ACTION_START = "dg.enforcement.START"
        const val ACTION_STOP = "dg.enforcement.STOP"

        fun start(context: Context, ips: List<String>) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString(KEY_IPS, ips.joinToString(","))
                .putBoolean(KEY_ENABLED, true)
                .apply()
            val intent = Intent(context, VpnRunner::class.java).setAction(ACTION_START)
            context.startService(intent)
        }

        fun stop(context: Context) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean(KEY_ENABLED, false)
                .apply()
            context.startService(Intent(context, VpnRunner::class.java).setAction(ACTION_STOP))
        }

        /** True when the user had enforcement switched on at the last start. */
        fun isEnabled(context: Context): Boolean =
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ENABLED, false)

        /** The IPs blocked at the last start, so enforcement can resume after a reboot. */
        fun blockedIps(context: Context): List<String> {
            val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_IPS, "") ?: ""
            return raw.split(",").map { it.trim() }.filter { it.isNotEmpty() }
        }

        fun setError(context: Context, msg: String) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(KEY_ERROR, msg).apply()
        }

        fun clearError(context: Context) {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY_ERROR).apply()
        }

        fun lastError(context: Context): String? =
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ERROR, null)
    }
}