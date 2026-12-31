import { beforeEach, describe, expect, it } from 'vitest';

import { useSettingsStore } from '../../stores/settingsStore';
import { providersHost } from '../providersHost';
import { createPluginAPI, createPluginProvidersHost } from './createPluginAPI';
import {
  parsePluginPermissions,
  PluginCapabilityError,
} from './pluginPermissions';

const expectDenied = async (run: () => unknown): Promise<void> => {
  let caught: unknown;
  try {
    await run();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(PluginCapabilityError);
};

describe('createPluginAPI capabilities', () => {
  beforeEach(() => {
    useSettingsStore.setState({ definitions: {}, values: {}, loaded: false });
  });

  it('defaults to deny-all with the none sentinel permission', async () => {
    const api = createPluginAPI('demo', 'Demo', ['none']);

    await expect(
      api.Http.fetch('https://example.com/music'),
    ).rejects.toBeInstanceOf(PluginCapabilityError);
    await expect(
      api.Settings.getGlobal('core.theme.dark'),
    ).rejects.toBeInstanceOf(PluginCapabilityError);
  });

  it('enforces capability checks across every guarded host domain', async () => {
    const api = createPluginAPI('demo', 'Demo', ['none']);

    await expectDenied(() =>
      api.Providers.register({
        id: 'demo-provider',
        kind: 'metadata',
        name: 'Demo',
      }),
    );
    await expectDenied(() =>
      api.Streaming.resolveCandidatesForTrack({
        title: 'x',
        artists: [],
        source: { provider: 'x', id: '1' },
      }),
    );
    await expectDenied(() => api.Metadata.search({ query: 'x' }));
    await expectDenied(() => api.Lyrics.getLyricsForTrack({} as never));
    await expectDenied(() => api.Dashboard.fetchTopTracks());
    await expectDenied(() => api.Discovery.getRecommendations([], {}));
    await expectDenied(() => api.Events.on('trackFinished', () => undefined));
    await expectDenied(() => api.Navigation.current());
    await expectDenied(() =>
      api.Views.register({
        id: 'demo-view',
        title: 'Demo',
        icon: 'Bug',
        routes: [],
      }),
    );
    await expectDenied(() => api.Queue.getQueue());
    await expectDenied(() => api.Playback.getState());
    await expectDenied(() => api.Favorites.getTracks());
    await expectDenied(() => api.Playlists.getIndex());
    await expectDenied(() => api.History.getEntries({ limit: 1, offset: 0 }));
    await expectDenied(() => api.Shell.openExternal('https://example.com'));
    await expectDenied(() => api.Ytdlp.search('query'));
    await expectDenied(() => api.DiscordPresence.getStatus());
  });

  it('keeps empty permissions as legacy access for registry plugin compatibility', async () => {
    const api = createPluginAPI('demo', 'Demo', []);
    useSettingsStore.setState({
      definitions: {},
      values: { 'core.demo.value': 'ok' },
      loaded: true,
    });

    expect(await api.Settings.getGlobal('core.demo.value')).toBe('ok');
  });

  it('grants declared capabilities', async () => {
    const api = createPluginAPI('demo', 'Demo', ['storage']);

    await api.Settings.setGlobal('core.demo.value', 'ok');
    expect(await api.Settings.getGlobal('core.demo.value')).toBe('ok');
  });

  it('lets a plugin unregister only providers it registered itself', async () => {
    const otherProvider = {
      id: 'demo-foreign-provider',
      kind: 'metadata' as const,
      name: 'Foreign',
    };
    providersHost.register(otherProvider);
    try {
      const api = createPluginAPI('demo', 'Demo', ['providers']);
      await expectDenied(() =>
        api.Providers.unregister('demo-foreign-provider'),
      );

      const ownProvider = {
        id: 'demo-own-provider',
        kind: 'metadata' as const,
        name: 'Own',
      };
      expect(api.Providers.register(ownProvider)).toBe('demo-own-provider');
      expect(api.Providers.unregister('demo-own-provider')).toBe(true);
    } finally {
      providersHost.unregister('demo-foreign-provider');
      providersHost.unregister('demo-own-provider');
    }
  });

  it('does not let a plugin clear or activate providers owned by another host', async () => {
    const foreignProvider = {
      id: 'demo-clear-foreign',
      kind: 'demo-clear-kind' as const,
      name: 'Foreign',
    };
    const ownProvider = {
      id: 'demo-clear-own',
      kind: 'demo-clear-kind' as const,
      name: 'Own',
    };
    providersHost.register(foreignProvider);
    try {
      const scopedHost = createPluginProvidersHost(
        'demo',
        parsePluginPermissions(['providers']),
        providersHost,
      );
      scopedHost.register(ownProvider);

      await expectDenied(() =>
        scopedHost.setActive('demo-clear-kind', 'demo-clear-foreign'),
      );
      await expectDenied(() =>
        scopedHost.setActive('demo-clear-kind', 'demo-unknown'),
      );
      scopedHost.setActive('demo-clear-kind', 'demo-clear-own');
      expect(scopedHost.getActive('demo-clear-kind')).toBe('demo-clear-own');

      scopedHost.clear();

      expect(
        providersHost.get('demo-clear-own', 'demo-clear-kind'),
      ).toBeUndefined();
      expect(
        providersHost.get('demo-clear-foreign', 'demo-clear-kind'),
      ).toBeDefined();
    } finally {
      providersHost.unregister('demo-clear-foreign');
      providersHost.unregister('demo-clear-own');
    }
  });

  it('blocks secrets, integrations and privacy switches from every plugin', async () => {
    useSettingsStore.setState({
      definitions: {
        'core.custom.passwordField': {
          id: 'core.custom.passwordField',
          title: 'Password',
          category: 'custom',
          kind: 'string',
          widget: { type: 'password' },
        },
        'core.theme.dark': {
          id: 'core.theme.dark',
          title: 'Dark',
          category: 'theme',
          kind: 'boolean',
          default: false,
        },
      },
      values: {
        'core.privacy.strictOffline': true,
        'core.lyrics.translate.apiKey': 'secret-key',
        'core.integrations.jam.apiUrl': 'https://jam.example/key',
        'core.custom.passwordField': 'hunter2',
        'core.theme.dark': true,
      },
      loaded: true,
    });

    for (const permissions of [['storage'], []]) {
      const api = createPluginAPI('demo', 'Demo', permissions);
      for (const id of [
        'core.privacy.strictOffline',
        'core.lyrics.translate.apiKey',
        'core.integrations.jam.apiUrl',
        'core.custom.passwordField',
        'core.plugins.autoUpdate',
      ]) {
        await expectDenied(() => api.Settings.getGlobal(id));
        await expectDenied(() => api.Settings.setGlobal(id, false));
      }
      const before = await api.Settings.getGlobal('core.theme.dark');
      await api.Settings.setGlobal('core.theme.dark', !before);
      expect(await api.Settings.getGlobal('core.theme.dark')).toBe(!before);
    }
    expect(
      useSettingsStore.getState().values['core.privacy.strictOffline'],
    ).toBe(true);
  });
});
