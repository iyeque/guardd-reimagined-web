package dg.enforcement

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Re-arms enforcement after the device reboots, but only when the user had it
 * switched on when the device went down.
 *
 * A plain `startService` call is not allowed from a boot receiver, so we bring
 * up the foreground service first; it then restores the VPN (see
 * [GuardForegroundService.ACTION_BOOT]).
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
        val ctx = context ?: return
        if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return
        if (!VpnRunner.isEnabled(ctx)) return
        GuardForegroundService.startForBoot(ctx)
    }
}
