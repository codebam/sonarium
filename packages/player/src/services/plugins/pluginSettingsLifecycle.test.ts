import { beforeEach, describe, expect, it } from 'vitest';

import { useCustomViewsStore } from '../../stores/customViewsStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { widgetRegistry } from '../widgetRegistry';
import { clearPluginArtifacts } from './pluginSettingsLifecycle';

describe('pluginSettingsLifecycle', () => {
  beforeEach(() => {
    useSettingsStore.setState({ definitions: {}, values: {}, loaded: true });
    useCustomViewsStore.setState({ views: {} });
  });

  it('clears plugin settings, widgets and custom views on unload or reload cleanup', () => {
    useSettingsStore.getState().register(
      [
        {
          id: 'enabled',
          title: 'Enabled',
          category: 'plugins',
          kind: 'boolean',
          default: true,
        },
      ],
      { type: 'plugin', pluginId: 'p1', pluginName: 'Plugin One' },
    );
    widgetRegistry.register('p1', 'widget', () => null);
    useCustomViewsStore.getState().register({
      pluginId: 'p1',
      pluginName: 'Plugin One',
      view: {
        id: 'view',
        title: 'View',
        icon: 'Bug',
        routes: [],
      },
      api: {} as never,
    });
    useCustomViewsStore.getState().register({
      pluginId: 'p2',
      pluginName: 'Plugin Two',
      view: {
        id: 'view',
        title: 'Other View',
        icon: 'Bug',
        routes: [],
      },
      api: {} as never,
    });

    clearPluginArtifacts('p1');

    expect(
      useSettingsStore.getState().definitions['plugin.p1.enabled'],
    ).toBeUndefined();
    expect(widgetRegistry.get('p1', 'widget')).toBeUndefined();
    expect(useCustomViewsStore.getState().views['p1/view']).toBeUndefined();
    expect(useCustomViewsStore.getState().views['p2/view']).toBeDefined();
  });
});
