import type { Artwork, ArtworkPurpose, ArtworkSet } from '@nuclearplayer/model';
import { pickArtwork as pickModelArtwork } from '@nuclearplayer/model';
import { setArtworkUrlFilter } from '@nuclearplayer/ui';

import { isReducedWorkActive, LOW_TIER_MAX_ARTWORK_PX } from './deviceTier';
import { isRequestBlocked, isStrictOfflineEnabled } from './privacyGuard';

/**
 * Artwork is rendered by the WebView (`<img>`, canvas color extraction,
 * MediaSession/notification artwork), outside the Rust/JS request guards.
 * Filter remote artwork URLs here while strict offline is on so the WebView
 * does not make a network image request behind the user's back.
 *
 * Local schemes (blob:, data:, file:, tauri:, asset:) and loopback URLs remain
 * available, matching the native request gate.
 */
export const isArtworkUrlAllowed = (
  url: string | null | undefined,
  strictOffline = isStrictOfflineEnabled(),
): boolean => {
  if (!url) {
    return false;
  }
  return !isRequestBlocked(url, strictOffline);
};

export const filterArtworkUrl = (
  url: string | null | undefined,
  strictOffline = isStrictOfflineEnabled(),
): string | undefined => {
  if (!url || !isArtworkUrlAllowed(url, strictOffline)) {
    return undefined;
  }
  return url;
};

export const filterArtworkUrls = (
  urls: readonly string[],
  strictOffline = isStrictOfflineEnabled(),
): string[] => urls.filter((url) => isArtworkUrlAllowed(url, strictOffline));

export const filterArtworkSet = (
  set: ArtworkSet | undefined,
  strictOffline = isStrictOfflineEnabled(),
): ArtworkSet | undefined => {
  if (!set?.items?.length) {
    return undefined;
  }
  const items = set.items.filter(
    (item) => Boolean(item.url) && isArtworkUrlAllowed(item.url, strictOffline),
  );
  return items.length > 0 ? { ...set, items } : undefined;
};

/**
 * Drop-in replacement for `pickArtwork` used by player views. It filters
 * disallowed remote artwork before scoring so an allowed lower-resolution or
 * differently-purposed item can still be shown instead of a blank cover.
 */
export const capArtworkTargetPx = (
  targetPx: number,
  purpose: ArtworkPurpose,
  reducedWork: boolean,
): number => {
  if (!reducedWork || !Number.isFinite(targetPx) || targetPx <= 0) {
    return targetPx;
  }
  // Thumbnails only need a tiny source; covers still look fine at 300 px on
  // a phone while avoiding 600-1000 px decodes in the WebView.
  const cap = purpose === 'thumbnail' ? 128 : LOW_TIER_MAX_ARTWORK_PX;
  return Math.min(targetPx, cap);
};

export const pickArtwork = (
  set: ArtworkSet | undefined,
  purpose: ArtworkPurpose,
  targetPx: number,
  strictOffline = isStrictOfflineEnabled(),
): Artwork | undefined => {
  const allowed = filterArtworkSet(set, strictOffline);
  if (!allowed) {
    return undefined;
  }
  const target = capArtworkTargetPx(targetPx, purpose, isReducedWorkActive());
  return pickModelArtwork(allowed, purpose, target);
};

// UI components render provider artwork directly through <img> / ImageReveal.
// Register the strict-offline filter once so every shared UI image path drops
// blocked remote URLs without each call site having to know about privacy.
setArtworkUrlFilter((url) => filterArtworkUrl(url));
