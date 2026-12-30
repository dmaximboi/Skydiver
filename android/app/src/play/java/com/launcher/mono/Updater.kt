package com.launcher.mono

/** Google Play delivers updates itself, so the Play build carries no installer. */
@Suppress("UNUSED_PARAMETER")
class Updater(activity: MainActivity) {
    fun install() {}

    fun release() {}
}
