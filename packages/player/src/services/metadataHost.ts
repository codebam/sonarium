import type {
  Album,
  AlbumRef,
  ArtistBio,
  ArtistRef,
  ArtistSocialStats,
  PlaylistRef,
  SearchCategory,
  SearchParams,
  SearchResults,
  TrackRef,
} from '@nuclearplayer/model';
import {
  MissingCapabilityError,
  type ArtistMetadataCapability,
  type MetadataHost,
  type MetadataProvider,
} from '@nuclearplayer/plugin-sdk';

import {
  normalizeAlbumDetails,
  normalizeAlbumRefs,
  normalizeArtistBio,
  normalizeArtistRefs,
  normalizeArtistSocialStats,
  normalizePlaylistRefs,
  normalizeSearchResults,
  normalizeTrackRefs,
} from './metadataNormalization';
import { providersHost } from './providersHost';

const ALL_CATEGORIES: SearchCategory[] = [
  'artists',
  'albums',
  'tracks',
  'playlists',
];

// Search results are re-requested on route remounts and focus changes with
// React Query's default staleTime. A short per-provider cache plus in-flight
// coalescing keeps mobile data use down without serving stale results for long.
const SEARCH_CACHE_TTL_MS = 60_000;
const SEARCH_CACHE_MAX_ENTRIES = 32;
type SearchCacheEntry = { results: SearchResults; expiresAt: number };
const searchCache = new WeakMap<
  MetadataProvider,
  Map<string, SearchCacheEntry>
>();
const pendingSearches = new WeakMap<
  MetadataProvider,
  Map<string, Promise<SearchResults>>
>();

const metadataSearchKey = (params: SearchParams): string =>
  [
    params.query,
    (params.types ?? []).join(','),
    params.limit === undefined ? '' : String(params.limit),
  ].join('|');

const runMetadataSearch = (
  provider: MetadataProvider,
  params: SearchParams,
): Promise<SearchResults> => {
  let pending = pendingSearches.get(provider);
  if (!pending) {
    pending = new Map();
    pendingSearches.set(provider, pending);
  }
  const key = metadataSearchKey(params);
  const existing = pending.get(key);
  if (existing) {
    return existing;
  }

  const request = (async () => {
    const results = normalizeSearchResults(
      await executeMetadataSearch(provider, params),
      provider.id,
    );
    let cache = searchCache.get(provider);
    if (!cache) {
      cache = new Map();
      searchCache.set(provider, cache);
    }
    cache.set(key, {
      results,
      expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
    });
    if (cache.size > SEARCH_CACHE_MAX_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) {
        cache.delete(oldest);
      }
    }
    return results;
  })();

  pending.set(key, request);
  const clear = () => {
    const active = pendingSearches.get(provider);
    if (active?.get(key) === request) {
      active.delete(key);
    }
  };
  void request.then(clear, clear);
  return request;
};

const onlyCategories = (values: string[] | undefined): SearchCategory[] => {
  if (!values) {
    return [];
  }

  // Dedupe categories and filter out junk
  const set = new Set<SearchCategory>(ALL_CATEGORIES);
  return values.filter((v): v is SearchCategory =>
    set.has(v as SearchCategory),
  );
};

const resolveTypes = (
  provider: MetadataProvider,
  requested: SearchCategory[] | undefined,
): SearchCategory[] => {
  return requested ?? onlyCategories(provider.searchCapabilities);
};

const executeMetadataSearch = async (
  provider: MetadataProvider,
  params: SearchParams,
): Promise<SearchResults> => {
  const unified =
    provider.searchCapabilities?.includes('unified') && provider.search;
  if (unified) {
    return provider.search!(params);
  }

  const types = resolveTypes(provider, params.types);
  const want = new Set(types);

  const artistsPromise =
    want.has('artists') && provider.searchArtists
      ? provider.searchArtists({ query: params.query, limit: params.limit })
      : undefined;
  const albumsPromise =
    want.has('albums') && provider.searchAlbums
      ? provider.searchAlbums({ query: params.query, limit: params.limit })
      : undefined;
  const tracksPromise =
    want.has('tracks') && provider.searchTracks
      ? provider.searchTracks({ query: params.query, limit: params.limit })
      : undefined;
  const playlistsPromise =
    want.has('playlists') && provider.searchPlaylists
      ? provider.searchPlaylists({ query: params.query, limit: params.limit })
      : undefined;

  const [artists, albums, tracks, playlists] = await Promise.all([
    artistsPromise ?? Promise.resolve(undefined),
    albumsPromise ?? Promise.resolve(undefined),
    tracksPromise ?? Promise.resolve(undefined),
    playlistsPromise ?? Promise.resolve(undefined),
  ]);

  const result: SearchResults = {};
  if (artists) {
    result.artists = artists;
  }
  if (albums) {
    result.albums = albums;
  }
  if (tracks) {
    result.tracks = tracks;
  }
  if (playlists) {
    result.playlists = playlists;
  }
  return result;
};

export const createMetadataHost = (): MetadataHost => {
  const getProvider = (providerId?: string): MetadataProvider | undefined =>
    providersHost.get<MetadataProvider>(
      providerId ?? providersHost.getActive('metadata'),
      'metadata',
    );

  const withArtistCapability =
    <TResult>(
      capability: ArtistMetadataCapability,
      method: keyof MetadataProvider,
      normalize: (
        raw: unknown,
        provider: MetadataProvider,
        entityId: string,
      ) => TResult,
    ) =>
    async (entityId: string, providerId?: string): Promise<TResult> => {
      const provider = getProvider(providerId);
      if (!provider) {
        throw new Error('No metadata provider available');
      }
      // If capabilities are declared, enforce them. If undeclared, attempt the
      // call so older/partial providers still work (the widget handles errors).
      if (
        provider.artistMetadataCapabilities &&
        !provider.artistMetadataCapabilities.includes(capability)
      ) {
        throw new MissingCapabilityError(capability, provider.name);
      }
      const raw = await (provider[method] as (id: string) => Promise<unknown>)!(
        entityId,
      );
      return normalize(raw, provider, entityId);
    };

  return {
    search: async (
      params: SearchParams,
      providerId?: string,
    ): Promise<SearchResults> => {
      const provider = getProvider(providerId);
      if (!provider) {
        throw new Error('No metadata provider available');
      }
      const key = metadataSearchKey(params);
      const cache = searchCache.get(provider);
      const cached = cache?.get(key);
      if (cached) {
        if (cached.expiresAt > Date.now()) {
          return cached.results;
        }
        cache?.delete(key);
      }
      return runMetadataSearch(provider, params);
    },

    fetchArtistBio: withArtistCapability<ArtistBio>(
      'artistBio',
      'fetchArtistBio',
      (raw, provider, entityId) =>
        normalizeArtistBio(raw, provider.id, entityId),
    ),
    fetchArtistSocialStats: withArtistCapability<ArtistSocialStats>(
      'artistSocialStats',
      'fetchArtistSocialStats',
      (raw, provider, entityId) =>
        normalizeArtistSocialStats(raw, provider.id, entityId),
    ),
    fetchArtistAlbums: withArtistCapability<AlbumRef[]>(
      'artistAlbums',
      'fetchArtistAlbums',
      (raw, provider) => normalizeAlbumRefs(raw, provider.id),
    ),
    fetchArtistTopTracks: withArtistCapability<TrackRef[]>(
      'artistTopTracks',
      'fetchArtistTopTracks',
      (raw, provider) => normalizeTrackRefs(raw, provider.id),
    ),
    fetchArtistPlaylists: withArtistCapability<PlaylistRef[]>(
      'artistPlaylists',
      'fetchArtistPlaylists',
      (raw, provider) => normalizePlaylistRefs(raw, provider.id),
    ),
    fetchArtistRelatedArtists: withArtistCapability<ArtistRef[]>(
      'artistRelatedArtists',
      'fetchArtistRelatedArtists',
      (raw, provider) => normalizeArtistRefs(raw, provider.id),
    ),

    fetchAlbumDetails: async (
      albumId: string,
      providerId?: string,
    ): Promise<Album> => {
      const provider = getProvider(providerId);
      if (!provider) {
        throw new Error('No metadata provider available');
      }
      if (!provider.albumMetadataCapabilities?.includes('albumDetails')) {
        throw new MissingCapabilityError('albumDetails', provider.name);
      }
      return normalizeAlbumDetails(
        await provider.fetchAlbumDetails!(albumId),
        provider.id,
        albumId,
      );
    },
  };
};

export const metadataHost = createMetadataHost();
