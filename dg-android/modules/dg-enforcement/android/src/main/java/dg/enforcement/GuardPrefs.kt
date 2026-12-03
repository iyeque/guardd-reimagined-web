package dg.enforcement

import android.content.Context
import android.content.SharedPreferences

object GuardPrefs {
    private fun prefs(ctx: Context): SharedPreferences =
        ctx.getSharedPreferences("dg_prefs", Context.MODE_PRIVATE)

    fun setBlockedApps(ctx: Context, apps: List<String>) {
        prefs(ctx).edit().putStringSet("blocked_apps", apps.toSet()).apply()
    }

    fun blockedApps(ctx: Context): Set<String> =
        prefs(ctx).getStringSet("blocked_apps", emptySet()) ?: emptySet()
}