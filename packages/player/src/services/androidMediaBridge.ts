import type { QueueItem, RepeatMode, Track } from '@nuclearplayer/model';

import { useQueueStore } from '../stores/queue/queueStore';
import { useSoundStore } from '../stores/soundStore';
import { pickArtwork } from './artwork';
import { lyricsHost } from './lyricsHost';
import { mediaLyricsFrom, type MediaLyrics } from './lyricsMediaExtras';
import {
  getLyricsOffsetMs,
  onLyricsOffsetChange,
  resetLyricsOffsetMs,
} from './lyricsOffset';
import { playbackManager } from './playback';
import { playbackSettings } from './playbackSettings';

/**
 * Mirrors playback state into the native Android MediaSession
 * (notification player, lock screen, quick-settings media, Samsung Now Bar,
 * Bluetooth / headphone buttons, watches, car head units) and routes the
 * system's transport actions back into the player.
 */

type Snapshot = {
  itemId: string;
  isPlaying: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  durationMs: number;
  artworkUrl: string;
};

const bridge = () =>
  typeof window !== 'undefined' &&
  typeof window.SonariumAndroid?.updateMediaSession === 'function'
    ? window.SonariumAndroid
    : undefined;

export const haptic = (kind: 'light' | 'medium' | 'heavy' = 'light') => {
  try {
    if (window.SonariumAndroid?.haptic) {
      window.SonariumAndroid.haptic(kind);
      return;
    }
    navigator.vibrate?.(kind === 'heavy' ? 25 : kind === 'medium' ? 15 : 8);
  } catch {
    // haptics are best-effort
  }
};

const artworkFor = (track: Track) =>
  pickArtwork(track.artwork, 'cover', 512)?.url ??
  pickArtwork(track.album?.artwork, 'cover', 512)?.url ??
  pickArtwork(track.artwork, 'thumbnail', 512)?.url ??
  pickArtwork(track.album?.artwork, 'thumbnail', 512)?.url ??
  '';

let initialized = false;

// Per-track lyrics serialized once; the session only needs them on change.
const MEDIA_LYRICS_CACHE_MAX_ENTRIES = 24;
const mediaLyrics = new Map<string, MediaLyrics>();
const lyricsRequests = new Map<string, Promise<void>>();

export const clearAndroidMediaLyricsCache = (): void => {
  mediaLyrics.clear();
};

const storeMediaLyrics = (itemId: string, lyrics: MediaLyrics) => {
  mediaLyrics.delete(itemId);
  mediaLyrics.set(itemId, lyrics);
  while (mediaLyrics.size > MEDIA_LYRICS_CACHE_MAX_ENTRIES) {
    const oldest = mediaLyrics.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    mediaLyrics.delete(oldest);
  }
};

type MediaSessionQueue = {
  items: { id: string }[];
  currentIndex: number;
  playOrder: string[];
  playCursor: number;
};

const shuffleCursorFor = (
  queue: MediaSessionQueue,
  currentItemId: string,
  shuffleEnabled: boolean,
): number | null => {
  if (
    !shuffleEnabled ||
    queue.playOrder.length !== queue.items.length ||
    queue.playCursor < 0 ||
    queue.playCursor >= queue.playOrder.length ||
    queue.playOrder[queue.playCursor] !== currentItemId
  ) {
    return null;
  }
  return queue.playCursor;
};

export const mediaSessionHasNext = (
  queue: MediaSessionQueue,
  currentItemId: string,
  repeatMode: RepeatMode,
  shuffleEnabled: boolean,
): boolean => {
  if (repeatMode === 'all') {
    return true;
  }
  const cursor = shuffleCursorFor(queue, currentItemId, shuffleEnabled);
  if (cursor !== null) {
    return cursor < queue.playOrder.length - 1;
  }
  return queue.currentIndex < queue.items.length - 1;
};

export const mediaSessionHasPrevious = (
  queue: MediaSessionQueue,
  currentItemId: string,
  repeatMode: RepeatMode,
  shuffleEnabled: boolean,
): boolean => {
  if (repeatMode === 'all') {
    return true;
  }
  const cursor = shuffleCursorFor(queue, currentItemId, shuffleEnabled);
  if (cursor !== null) {
    return cursor > 0;
  }
  return queue.currentIndex > 0;
};

export const initAndroidMediaBridge = () => {
  const native = bridge();
  if (initialized || !native) {
    return;
  }
  initialized = true;

  window.__NUCLEAR_MEDIA_ACTION__ = (action, positionMs) => {
    const queue = useQueueStore.getState();
    switch (action) {
      case 'play':
        playbackManager.play();
        break;
      case 'pause':
        playbackManager.pause();
        break;
      case 'toggle':
        playbackManager.toggle();
        break;
      case 'next':
        queue.goToNext();
        break;
      case 'previous': {
        // Behave like every other player: restart the track if we're past 3s.
        const seek = useSoundStore.getState().seek;
        if (Number.isFinite(seek) && seek > 3) {
          useSoundStore.getState().seekTo(0);
        } else {
          queue.goToPrevious();
        }
        break;
      }
      case 'seek':
        if (
          typeof positionMs !== 'number' ||
          !Number.isFinite(positionMs) ||
          positionMs < 0
        ) {
          break;
        }
        useSoundStore.getState().seekTo(positionMs / 1000);
        break;
    }
  };

  let last: Snapshot | undefined;
  let lastSeekSec = 0;
  let lastPushAt = 0;
  let lastSeekVersion = useSoundStore.getState().seekVersion;
  let emptyStopTimer: ReturnType<typeof setTimeout> | undefined;

  const activeItemId = (): string | undefined => {
    const queue = useQueueStore.getState();
    const srcItemId = useSoundStore.getState().srcItemId;
    const audible = srcItemId
      ? queue.items.find((entry) => entry.id === srcItemId)
      : undefined;
    return (audible ?? queue.getCurrentItem())?.id;
  };

  const pushLyrics = (itemId: string) => {
    const native = bridge();
    if (!native?.updateMediaSessionLyrics) {
      return;
    }
    const cached = mediaLyrics.get(itemId);
    native.updateMediaSessionLyrics(
      cached?.lrc ?? '',
      cached?.plain ?? '',
      getLyricsOffsetMs(),
    );
  };

  const requestLyrics = (item: QueueItem) => {
    if (mediaLyrics.has(item.id) || lyricsRequests.has(item.id)) {
      return;
    }
    const request = lyricsHost
      .getLyricsForTrack(item.track)
      .then((results) => {
        storeMediaLyrics(item.id, mediaLyricsFrom(results[0]?.lyrics));
      })
      .catch(() => {
        storeMediaLyrics(item.id, { lrc: '', plain: '' });
      })
      .finally(() => {
        lyricsRequests.delete(item.id);
        const current = useQueueStore.getState().getCurrentItem();
        const srcItemId = useSoundStore.getState().srcItemId;
        if (current?.id === item.id || srcItemId === item.id) {
          pushLyrics(item.id);
        }
      });
    lyricsRequests.set(item.id, request);
  };

  const push = (force = false) => {
    const queueState = useQueueStore.getState();
    const currentItem = queueState.getCurrentItem();
    const sound = useSoundStore.getState();
    const audibleItem = sound.srcItemId
      ? queueState.items.find((entry) => entry.id === sound.srcItemId)
      : undefined;
    const item = audibleItem ?? currentItem;
    const queue =
      audibleItem && currentItem && audibleItem.id !== currentItem.id
        ? {
            ...queueState,
            currentIndex: queueState.items.findIndex(
              (entry) => entry.id === audibleItem.id,
            ),
          }
        : queueState;

    if (!item) {
      // "Clear queue then add tracks" briefly exposes an empty queue. Stopping
      // the service immediately killed the source that was just starting.
      if (last && !emptyStopTimer) {
        emptyStopTimer = setTimeout(() => {
          emptyStopTimer = undefined;
          if (!useQueueStore.getState().getCurrentItem()) {
            native.clearMediaSession?.();
            last = undefined;
          }
        }, 2_000);
      }
      return;
    }
    if (emptyStopTimer) {
      clearTimeout(emptyStopTimer);
      emptyStopTimer = undefined;
    }

    if (last && last.itemId !== item.id) {
      resetLyricsOffsetMs();
    }

    const durationSeconds =
      Number.isFinite(sound.duration) && sound.duration > 0
        ? sound.duration
        : Number.isFinite(item.track.durationMs)
          ? (item.track.durationMs ?? 0) / 1000
          : 0;
    const seekSeconds = Number.isFinite(sound.seek)
      ? Math.max(0, sound.seek)
      : 0;
    const repeatMode = playbackSettings.repeatMode;
    const shuffleEnabled = playbackSettings.shuffleEnabled;
    const snapshot: Snapshot = {
      itemId: item.id,
      isPlaying: sound.status === 'playing',
      hasPrevious: mediaSessionHasPrevious(
        queue,
        item.id,
        repeatMode,
        shuffleEnabled,
      ),
      hasNext: mediaSessionHasNext(queue, item.id, repeatMode, shuffleEnabled),
      durationMs: Math.max(0, Math.round(durationSeconds * 1000)),
      artworkUrl: artworkFor(item.track),
    };

    // Detect user seeks: an explicit seek command or a position jump relative
    // to wall-clock extrapolation. While paused there are no position ticks,
    // so any real move is a seek and must reach the session even if small.
    const now = Date.now();
    const expected =
      lastSeekSec + (last?.isPlaying ? (now - lastPushAt) / 1000 : 0);
    const seekTolerance = last?.isPlaying ? 2.5 : 0.25;
    const seeked =
      sound.seekVersion !== lastSeekVersion ||
      Math.abs(seekSeconds - expected) > seekTolerance;

    const changed =
      force ||
      !last ||
      seeked ||
      last.itemId !== snapshot.itemId ||
      last.isPlaying !== snapshot.isPlaying ||
      last.hasPrevious !== snapshot.hasPrevious ||
      last.hasNext !== snapshot.hasNext ||
      last.artworkUrl !== snapshot.artworkUrl ||
      Math.abs(last.durationMs - snapshot.durationMs) > 1000;

    lastSeekSec = seekSeconds;
    lastSeekVersion = sound.seekVersion;
    lastPushAt = now;
    if (!changed) {
      return;
    }
    last = snapshot;

    const track = item.track;
    try {
      const cachedLyrics = mediaLyrics.get(snapshot.itemId);
      native.updateMediaSession?.(
        track.title ?? 'Unknown track',
        track.artists?.map((a) => a.name).join(', ') || 'Unknown artist',
        track.album?.title ?? '',
        snapshot.artworkUrl,
        snapshot.isPlaying,
        Math.round(seekSeconds * 1000),
        snapshot.durationMs,
        snapshot.hasPrevious,
        snapshot.hasNext,
        cachedLyrics?.lrc ?? '',
        cachedLyrics?.plain ?? '',
        getLyricsOffsetMs(),
      );
      requestLyrics(item);
    } catch {
      // Native bridge unavailable (e.g. during reload); try again next tick.
      last = undefined;
    }
  };

  useQueueStore.subscribe(() => push());
  useSoundStore.subscribe(() => push());
  onLyricsOffsetChange(() => {
    const itemId = activeItemId();
    if (itemId) {
      pushLyrics(itemId);
    }
  });
  push(true);
};
