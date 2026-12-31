import type { SettingDefinition } from '@nuclearplayer/plugin-sdk';

import { useCustomViewsStore } from '../../stores/customViewsStore';
import {
  removePluginSettingValues,
  unregisterPluginSettings,
  useSettingsStore,
} from '../../stores/settingsStore';
import { widgetRegistry } from '../widgetRegistry';

const archivedSettings = new Map<string, SettingDefinition[]>();

export const archiveAndUnregisterPluginSettings = (pluginId: string): void => {
  const removed = unregisterPluginSettings(pluginId);
  if (removed.length > 0) {
    archivedSettings.set(pluginId, removed);
  }
  widgetRegistry.unregisterPlugin(pluginId);
};

export const restoreArchivedPluginSettings = (
  pluginId: string,
  pluginName?: string,
): void => {
  const definitions = archivedSettings.get(pluginId);
  if (!definitions || definitions.length === 0) {
    return;
  }
  useSettingsStore
    .getState()
    .register(definitions, { type: 'plugin', pluginId, pluginName });
};

export const forgetArchivedPluginSettings = (pluginId: string): void => {
  archivedSettings.delete(pluginId);
};

const unregisterPluginViews = (pluginId: string): void => {
  const customViews = useCustomViewsStore.getState();
  for (const registered of Object.values(customViews.views)) {
    if (registered.pluginId === pluginId) {
      customViews.unregister(pluginId, registered.view.id);
    }
  }
};

export const clearPluginArtifacts = (
  pluginId: string,
  removeValues = false,
): void => {
  unregisterPluginSettings(pluginId);
  widgetRegistry.unregisterPlugin(pluginId);
  unregisterPluginViews(pluginId);
  archivedSettings.delete(pluginId);
  if (removeValues) {
    removePluginSettingValues(pluginId);
  }
};
