import { NuclearPluginAPI } from '@nuclearplayer/plugin-sdk';
import type {
  ProviderDescriptor,
  ProviderKind,
  ProvidersHost,
} from '@nuclearplayer/plugin-sdk';

import { dashboardHost } from '../../services/dashboardHost';
import { createPluginDiscordPresenceHost } from '../../services/discordPresenceHost';
import { discoveryHost } from '../../services/discoveryHost';
import { eventBus } from '../../services/eventBus';
import { favoritesHost } from '../../services/favoritesHost';
import { historyHost } from '../../services/historyHost';
import { httpHost } from '../../services/httpHost';
import { createLoggerHost } from '../../services/loggerHost';
import { lyricsHost } from '../../services/lyricsHost';
import { metadataHost } from '../../services/metadataHost';
import { navigationHost } from '../../services/navigationHost';
import { playbackHost } from '../../services/playbackHost';
import { playlistsHost } from '../../services/playlistsHost';
import { createPrivacyHttpHost } from '../../services/privacyHttpHost';
import { providersHost } from '../../services/providersHost';
import { queueHost } from '../../services/queueHost';
import { createPluginSettingsHost } from '../../services/settingsHost';
import { shellHost } from '../../services/shellHost';
import { streamingHost } from '../../services/streamingHost';
import { createViewsHost } from '../../services/viewsHost';
import { widgetRegistry } from '../../services/widgetRegistry';
import { ytdlpHost } from '../../services/ytdlpHost';
import {
  guardHost,
  parsePluginPermissions,
  PluginCapabilityError,
  requireCapability,
  requireUnrestrictedNetwork,
  type PluginCapabilities,
} from './pluginPermissions';

// Remember which plugin registered each provider so one plugin cannot hijack
// another plugin's provider. Host-registered fallbacks (the built-in youtube
// fallback) are replaceable by the matching plugin.
const pluginProviderOwners = new Map<string, string>();

export const createPluginProvidersHost = (
  pluginId: string,
  capabilities: PluginCapabilities,
  host: ProvidersHost,
): ProvidersHost => {
  const ownProviderIds = new Set<string>();
  const requireProviders = () =>
    requireCapability(pluginId, capabilities, 'providers');

  return {
    register<T extends ProviderDescriptor>(provider: T): string {
      requireProviders();
      if (
        provider &&
        typeof provider === 'object' &&
        typeof provider.id === 'string' &&
        typeof provider.kind === 'string'
      ) {
        const existing = host
          .list()
          .find((candidate) => candidate.id === provider.id);
        const owner = pluginProviderOwners.get(provider.id);
        const hostFallbackYoutube =
          provider.id === 'youtube' && provider.kind === 'streaming';
        if (
          existing &&
          !ownProviderIds.has(provider.id) &&
          ((owner !== undefined && owner !== pluginId) ||
            (owner === undefined && !hostFallbackYoutube))
        ) {
          throw new PluginCapabilityError(
            pluginId,
            'providers',
            `plugin ${pluginId} cannot replace provider ${provider.id} owned by another host or plugin`,
          );
        }
      }
      const returnedId = host.register(provider);
      ownProviderIds.add(returnedId);
      pluginProviderOwners.set(returnedId, pluginId);
      return returnedId;
    },
    unregister(providerId: string): boolean {
      requireProviders();
      if (!ownProviderIds.has(providerId)) {
        throw new PluginCapabilityError(
          pluginId,
          'providers',
          `plugin ${pluginId} cannot unregister provider ${providerId} it does not own`,
        );
      }
      ownProviderIds.delete(providerId);
      if (pluginProviderOwners.get(providerId) === pluginId) {
        pluginProviderOwners.delete(providerId);
      }
      return host.unregister(providerId);
    },
    list<K extends ProviderKind = ProviderKind>(kind?: K) {
      requireProviders();
      return host.list<K>(kind);
    },
    get<T extends ProviderDescriptor>(
      providerId: string | undefined,
      kind: ProviderKind,
    ) {
      requireProviders();
      return host.get<T>(providerId, kind);
    },
    clear() {
      requireProviders();
      for (const providerId of [...ownProviderIds]) {
        host.unregister(providerId);
        if (pluginProviderOwners.get(providerId) === pluginId) {
          pluginProviderOwners.delete(providerId);
        }
      }
      ownProviderIds.clear();
    },
    getActive(kind: ProviderKind) {
      requireProviders();
      return host.getActive(kind);
    },
    setActive(kind: ProviderKind, providerId: string) {
      requireProviders();
      if (!ownProviderIds.has(providerId) || !host.get(providerId, kind)) {
        throw new PluginCapabilityError(
          pluginId,
          'providers',
          `plugin ${pluginId} cannot activate provider ${providerId} it does not own`,
        );
      }
      host.setActive(kind, providerId);
    },
    subscribe(listener: () => void) {
      requireProviders();
      return host.subscribe(listener);
    },
    resolveActiveOnBootstrap() {
      requireProviders();
      host.resolveActiveOnBootstrap();
    },
  };
};

export const createPluginAPI = (
  pluginId: string,
  displayName: string,
  permissions: readonly string[] = [],
): NuclearPluginAPI => {
  const capabilities = parsePluginPermissions(permissions);

  const guardedYtdlp = new Proxy(ytdlpHost, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof value !== 'function') {
        return value;
      }
      return (...args: unknown[]) => {
        requireUnrestrictedNetwork(pluginId, capabilities);
        return Reflect.apply(value, target, args);
      };
    },
  });

  const api: NuclearPluginAPI = new NuclearPluginAPI({
    settingsHost: createPluginSettingsHost(pluginId, displayName, capabilities),
    queueHost: guardHost(queueHost, pluginId, capabilities, 'queue'),
    providersHost: createPluginProvidersHost(
      pluginId,
      capabilities,
      providersHost,
    ),
    streamingHost: guardHost(
      streamingHost,
      pluginId,
      capabilities,
      'streaming',
    ),
    metadataHost: guardHost(metadataHost, pluginId, capabilities, 'metadata'),
    httpHost: createPrivacyHttpHost(pluginId, httpHost, permissions),
    ytdlpHost: guardedYtdlp,
    favoritesHost: guardHost(
      favoritesHost,
      pluginId,
      capabilities,
      'favorites',
    ),
    playbackHost: guardHost(playbackHost, pluginId, capabilities, 'playback'),
    playlistsHost: guardHost(
      playlistsHost,
      pluginId,
      capabilities,
      'playlists',
    ),
    dashboardHost: guardHost(
      dashboardHost,
      pluginId,
      capabilities,
      'dashboard',
    ),
    discoveryHost: guardHost(
      discoveryHost,
      pluginId,
      capabilities,
      'discovery',
    ),
    eventsHost: guardHost(eventBus, pluginId, capabilities, 'events'),
    shellHost: guardHost(shellHost, pluginId, capabilities, 'shell'),
    lyricsHost: guardHost(lyricsHost, pluginId, capabilities, 'lyrics'),
    navigationHost: guardHost(
      navigationHost,
      pluginId,
      capabilities,
      'navigation',
    ),
    historyHost: guardHost(historyHost, pluginId, capabilities, 'history'),
    discordPresenceHost: guardHost(
      createPluginDiscordPresenceHost(pluginId),
      pluginId,
      capabilities,
      'discord-presence',
    ),
    viewsHost: guardHost(
      createViewsHost(pluginId, displayName, () => api),
      pluginId,
      capabilities,
      'views',
    ),
    widgetRegistry,
    pluginId,
    loggerHost: createLoggerHost(pluginId),
  });
  return api;
};
