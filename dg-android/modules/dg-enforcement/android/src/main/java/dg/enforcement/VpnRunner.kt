package dg.enforcement

import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import java.io.FileInputStream

/**
 * VPN spike: establishes a TUN, reads a comma-separated blocked-domains list
 * from prefs, and drops IPv4 TCP/UDP packets whose destination is a resolved
 * blocked IP, plus DNS queries for blocked domains. Filter-only: allowed
 * packets are read but not forwarded yet (documented in the README).
 */
class VpnRunner : VpnService() {
    private var tun: ParcelFileDescriptor? = null
    private val blockedIps = HashSet<String>()
    private val blockedDomains = HashSet<String>()

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        val fd = buildTun() ?: return START_NOT_STICKY
        tun = fd
        reloadRules()
        Thread {
            val input = FileInputStream(fd.fileDescriptor)
            val buf = ByteArray(65536)
            while (true) {
                val len = try { input.read(buf) } catch (e: Exception) { break }
                if (len <= 0) break
                if (isBlocked(buf, len)) continue
                // Filter-only spike: allowed packets are not forwarded yet.
            }
        }.start()
        return START_STICKY
    }

    override fun onRevoke() {
        try { tun?.close() } catch (e: Exception) { }
        stopSelf()
    }

    override fun onDestroy() {
        try { tun?.close() } catch (e: Exception) { }
        super.onDestroy()
    }

    private fun buildTun(): ParcelFileDescriptor? = try {
        Builder()
            .setSession("digital-guardian")
            .setMtu(1500)
            .addAddress("10.8.0.1", 32)
            .addRoute("0.0.0.0", 0)
            .addDnsServer("10.8.0.2")
            .allowBlockedEstablishedConnections()
            .establish()
    } catch (e: Exception) {
        null
    }

    private fun reloadRules() {
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        val raw = prefs.getString(KEY_DOMAINS, "") ?: ""
        blockedDomains.clear()
        raw.split(",").map { it.trim().lowercase().removePrefix("www.") }
            .filter { it.isNotEmpty() }.forEach(blockedDomains::add)
        blockedIps.clear()
        blockedDomains.forEach { domain ->
            try {
                java.net.InetAddress.getAllByName(domain).forEach { blockedIps.add(it.hostAddress) }
            } catch (_: Exception) {
                // Unresolvable at start: allow, so a typo doesn't blackhole the network.
            }
        }
    }

    private fun isBlocked(packet: ByteArray, len: Int): Boolean {
        if (len < 20) return false
        return packet[0].toInt() shr 4 == 4 && isBlockedV4(packet, len)
    }

    private fun isBlockedV4(p: ByteArray, len: Int): Boolean {
        val ihl = (p[0].toInt() and 0x0F) * 4
        if (len < ihl + 8) return false
        val proto = p[9].toInt() and 0xFF
        if (proto != 6 && proto != 17) return false
        val dst = p.copyOfRange(ihl + 16, ihl + 20).toIpv4()
        if (dst in blockedIps) return true
        if (proto == 17 && (p[ihl + 20].toInt() and 0xFF) == 53) {
            val qname = extractDnsQueryName(p, ihl + 20, len)
            if (qname != null && blockedDomains.any { qname == it || qname.endsWith(".$it") }) return true
        }
        return false
    }

    private fun extractDnsQueryName(p: ByteArray, udpPayload: Int, len: Int): String? {
        if (udpPayload >= len) return null
        var i = udpPayload + 12
        val labels = mutableListOf<String>()
        while (i < len) {
            val l = p[i].toInt() and 0xFF
            if (l == 0) break
            if (l and 0xC0 == 0xC0) return null
            i++
            if (i + l > len) return null
            labels += p.copyOfRange(i, i + l).decodeToString()
            i += l
        }
        return labels.joinToString(".")
    }

    private fun ByteArray.toIpv4(): String =
        (offset until offset + 4).joinToString(".") { (this[it].toInt() and 0xFF).toString() }

    companion object {
        private const val PREFS = "dg_prefs"
        private const val KEY_DOMAINS = "blocked_domains"
        const val ACTION_START = "dg.enforcement.START"
        const val ACTION_STOP = "dg.enforcement.STOP"

        fun start(context: Context, domains: List<String>) {
            val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            prefs.edit().putString(KEY_DOMAINS, domains.joinToString(",")).apply()
            val intent = Intent(context, VpnRunner::class.java).setAction(ACTION_START)
            context.startService(intent)
        }

        fun stop(context: Context) {
            context.startService(Intent(context, VpnRunner::class.java).setAction(ACTION_STOP))
        }
    }
}