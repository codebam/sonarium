package com.sonarium.app

import android.media.AudioDeviceInfo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AudioRoutePolicyTest {
  @Test
  fun classifiesBluetoothProfilesAndRemoteRoutes() {
    val bluetoothTypes = listOf(
      AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
      AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
      AudioDeviceInfo.TYPE_BLE_HEADSET,
      AudioDeviceInfo.TYPE_BLE_SPEAKER,
      AudioDeviceInfo.TYPE_BLE_BROADCAST,
      AudioDeviceInfo.TYPE_HEARING_AID,
    )
    bluetoothTypes.forEach { type ->
      assertTrue(AudioRoutePolicy.isBluetoothType(type))
      assertTrue(AudioRoutePolicy.isRemoteType(type))
    }
    assertTrue(AudioRoutePolicy.isRemoteType(AudioDeviceInfo.TYPE_USB_HEADSET))
    assertTrue(AudioRoutePolicy.isRemoteType(AudioDeviceInfo.TYPE_HDMI))
    assertTrue(AudioRoutePolicy.isRemoteType(AudioDeviceInfo.TYPE_LINE_ANALOG))
    assertFalse(AudioRoutePolicy.isBluetoothType(AudioDeviceInfo.TYPE_USB_HEADSET))
  }

  @Test
  fun localOutputsAreNotRemote() {
    assertTrue(AudioRoutePolicy.isLocalOutputType(AudioDeviceInfo.TYPE_BUILTIN_SPEAKER))
    assertTrue(AudioRoutePolicy.isLocalOutputType(AudioDeviceInfo.TYPE_WIRED_HEADPHONES))
    assertFalse(AudioRoutePolicy.isRemoteType(AudioDeviceInfo.TYPE_BUILTIN_SPEAKER))
    assertFalse(AudioRoutePolicy.isRemoteType(AudioDeviceInfo.TYPE_WIRED_HEADSET))
  }

  @Test
  fun labelsBluetoothProfilesForDiagnostics() {
    assertEquals("A2DP", AudioRoutePolicy.bluetoothProfileLabel(AudioDeviceInfo.TYPE_BLUETOOTH_A2DP))
    assertEquals("SCO", AudioRoutePolicy.bluetoothProfileLabel(AudioDeviceInfo.TYPE_BLUETOOTH_SCO))
    assertEquals("LE Audio", AudioRoutePolicy.bluetoothProfileLabel(AudioDeviceInfo.TYPE_BLE_HEADSET))
    assertEquals("Hearing aid", AudioRoutePolicy.bluetoothProfileLabel(AudioDeviceInfo.TYPE_HEARING_AID))
    assertEquals("bluetooth", AudioRoutePolicy.deviceTypeLabel(AudioDeviceInfo.TYPE_BLE_SPEAKER))
    assertEquals("speaker", AudioRoutePolicy.deviceTypeLabel(AudioDeviceInfo.TYPE_BUILTIN_SPEAKER))
  }

  @Test
  fun noisyPauseKeepsRemoteRoutesPlaying() {
    assertFalse(
      AudioRoutePolicy.shouldPauseForNoisy(
        routedType = AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
        attributeRouteType = null,
        bluetoothA2dpActive = true,
        bluetoothScoActive = false,
        remoteConnectedRecently = false,
      ),
    )
    assertFalse(
      AudioRoutePolicy.shouldPauseForNoisy(
        routedType = null,
        attributeRouteType = AudioDeviceInfo.TYPE_BLE_HEADSET,
        bluetoothA2dpActive = false,
        bluetoothScoActive = false,
        remoteConnectedRecently = false,
      ),
    )
    assertFalse(
      AudioRoutePolicy.shouldPauseForNoisy(
        routedType = null,
        attributeRouteType = null,
        bluetoothA2dpActive = false,
        bluetoothScoActive = true,
        remoteConnectedRecently = false,
      ),
    )
    assertFalse(
      AudioRoutePolicy.shouldPauseForNoisy(
        routedType = null,
        attributeRouteType = null,
        bluetoothA2dpActive = false,
        bluetoothScoActive = false,
        remoteConnectedRecently = true,
      ),
    )
  }

  @Test
  fun noisyPauseStopsOnLocalOrUnknownRoutes() {
    // Routed speaker wins over a stale Bluetooth flag: a genuine unplug.
    assertTrue(
      AudioRoutePolicy.shouldPauseForNoisy(
        routedType = AudioDeviceInfo.TYPE_BUILTIN_SPEAKER,
        attributeRouteType = null,
        bluetoothA2dpActive = true,
        bluetoothScoActive = false,
        remoteConnectedRecently = true,
      ),
    )
    assertTrue(
      AudioRoutePolicy.shouldPauseForNoisy(
        routedType = null,
        attributeRouteType = AudioDeviceInfo.TYPE_BUILTIN_SPEAKER,
        bluetoothA2dpActive = false,
        bluetoothScoActive = false,
        remoteConnectedRecently = false,
      ),
    )
    assertTrue(
      AudioRoutePolicy.shouldPauseForNoisy(
        routedType = null,
        attributeRouteType = null,
        bluetoothA2dpActive = false,
        bluetoothScoActive = false,
        remoteConnectedRecently = false,
      ),
    )
  }
}
