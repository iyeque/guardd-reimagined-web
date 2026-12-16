package dg.enforcement

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/**
 * Foreground service that posts the persistent "enforcement active"
 * notification for the VPN session.
 */
class GuardForegroundService : Service() {
    override fun onCreate() {
        super.onCreate()
        createChannel()
        startForeground(NOTIF_ID, buildNotification("Digital Guardian active", "Enforcement running"))
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        if (intent?.action == ACTION_BOOT) {
            // Already foreground here (see onCreate), so starting the VPN service
            // from this background-launched context is allowed.
            if (VpnRunner.isEnabled(this)) {
                VpnRunner.start(this, VpnRunner.blockedIps(this))
            }
        }
        return START_STICKY
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(CHANNEL, "Enforcement active", NotificationManager.IMPORTANCE_LOW)
            )
        }
    }

    private fun buildNotification(title: String, text: String): android.app.Notification =
        NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.dg_notification)
            .setContentTitle(title)
            .setContentText(text)
            .setOngoing(true)
            .build()

    companion object {
        private const val CHANNEL = "enforcement"
        private const val NOTIF_ID = 42
        const val ACTION_STOP = "dg.enforcement.STOP_SERVICE"
        const val ACTION_BOOT = "dg.enforcement.BOOT"

        fun start(context: Context) {
            val intent = Intent(context, GuardForegroundService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        /** Re-arms enforcement after a reboot. Safe to call from a boot receiver. */
        fun startForBoot(context: Context) {
            val intent = Intent(context, GuardForegroundService::class.java).setAction(ACTION_BOOT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.startService(Intent(context, GuardForegroundService::class.java).setAction(ACTION_STOP))
        }
    }
}