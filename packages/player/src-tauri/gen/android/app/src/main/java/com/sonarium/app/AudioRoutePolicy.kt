package com.sonarium.app

import android.media.AudioDeviceInfo

/**
 * Pure output-route classification shared by the media service and the
 * diagnostics bridge. [AudioDeviceInfo] is only read for its type constants.
 */
object AudioRoutePolicy {
  fun isBluetoothType(type: Int): Boolean = when (type) {
    AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
    AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
    AudioDeviceInfo.TYPE_BLE_HEADSET,
    AudioDeviceInfo.TYPE_BLE_SPEAKER,
    AudioDeviceInfo.TYPE_BLE_BROADCAST,
    AudioDeviceInfo.TYPE_HEARING_AID,
    -> true
    else -> false
  }

  fun isRemoteType(type: Int): Boolean =
    isBluetoothType(type) ||
      when (type) {
        AudioDeviceInfo.TYPE_USB_DEVICE,
        AudioDeviceInfo.TYPE_USB_HEADSET,
        AudioDeviceInfo.TYPE_USB_ACCESSORY,
        AudioDeviceInfo.TYPE_HDMI,
        AudioDeviceInfo.TYPE_HDMI_ARC,
        AudioDeviceInfo.TYPE_HDMI_EARC,
        AudioDeviceInfo.TYPE_DOCK,
        AudioDeviceInfo.TYPE_LINE_ANALOG,
        AudioDeviceInfo.TYPE_LINE_DIGITAL,
        AudioDeviceInfo.TYPE_AUX_LINE,
        -> true
        else -> false
      }

  fun isLocalOutputType(type: Int): Boolean = when (type) {
    AudioDeviceInfo.TYPE_BUILTIN_SPEAKER,
    AudioDeviceInfo.TYPE_BUILTIN_EARPIECE,
    AudioDeviceInfo.TYPE_WIRED_HEADSET,
    AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
    -> true
    else -> false
  }

  fun bluetoothProfileLabel(type: Int?): String = when (type) {
    AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> "A2DP"
    AudioDeviceInfo.TYPE_BLUETOOTH_SCO -> "SCO"
    AudioDeviceInfo.TYPE_BLE_HEADSET,
    AudioDeviceInfo.TYPE_BLE_SPEAKER,
    -> "LE Audio"
    AudioDeviceInfo.TYPE_BLE_BROADCAST -> "LE Broadcast"
    AudioDeviceInfo.TYPE_HEARING_AID -> "Hearing aid"
    else -> ""
  }

  fun deviceTypeLabel(type: Int?): String = when (type) {
    null -> "system"
    AudioDeviceInfo.TYPE_USB_DEVICE,
    AudioDeviceInfo.TYPE_USB_HEADSET,
    AudioDeviceInfo.TYPE_USB_ACCESSORY,
    -> "usb"
    AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
    AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
    AudioDeviceInfo.TYPE_BLE_HEADSET,
    AudioDeviceInfo.TYPE_BLE_SPEAKER,
    AudioDeviceInfo.TYPE_BLE_BROADCAST,
    AudioDeviceInfo.TYPE_HEARING_AID,
    -> "bluetooth"
    AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
    AudioDeviceInfo.TYPE_WIRED_HEADSET,
    -> "wired"
    AudioDeviceInfo.TYPE_BUILTIN_SPEAKER,
    AudioDeviceInfo.TYPE_BUILTIN_EARPIECE,
    -> "speaker"
    else -> "system"
  }

  /**
   * On ACTION_AUDIO_BECOMING_NOISY, keep playing when the selected route is
   * still a remote/Bluetooth output. Prefer the actual AudioTrack route, then
   * the route Android reports for media attributes, then active Bluetooth
   * flags. A remote device that just connected counts as a route switch, not
   * an unplug; when the route is unknown, pause (safer than leaking audio to
   * the built-in speaker).
   */
  fun shouldPauseForNoisy(
    routedType: Int?,
    attributeRouteType: Int?,
    bluetoothA2dpActive: Boolean,
    bluetoothScoActive: Boolean,
    remoteConnectedRecently: Boolean,
  ): Boolean {
    val activeType = routedType ?: attributeRouteType
    if (activeType != null) return !isRemoteType(activeType)
    if (bluetoothA2dpActive || bluetoothScoActive) return false
    if (remoteConnectedRecently) return false
    return true
  }
}
