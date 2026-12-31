import { describe, expect, it } from 'vitest';

import type { Track } from '@nuclearplayer/model';

import {
  albumArtistFor,
  mediaSessionDurationMs,
  mediaSessionHasNext,
  mediaSessionHasPrevious,
} from './androidMediaBridge';

const queue = (
  itemIds: string[],
  currentIndex: number,
  playOrder: string[] = itemIds,
  playCursor = currentIndex,
) => ({
  items: itemIds.map((id) => ({ id })),
  currentIndex,
  playOrder,
  playCursor,
});

describe('mediaSessionHasNext', () => {
  it('uses the visible index when shuffle is disabled', () => {
    expect(
      mediaSessionHasNext(queue(['a', 'b', 'c'], 1), 'b', 'off', false),
    ).toBe(true);
    expect(
      mediaSessionHasNext(queue(['a', 'b', 'c'], 2), 'c', 'off', false),
    ).toBe(false);
  });

  it('uses the shuffle cursor order instead of the visible list end', () => {
    const shuffled = queue(['a', 'b', 'c'], 2, ['c', 'a', 'b'], 0);
    expect(mediaSessionHasNext(shuffled, 'c', 'off', true)).toBe(true);

    const atShuffleEnd = queue(['a', 'b', 'c'], 0, ['b', 'c', 'a'], 2);
    expect(mediaSessionHasNext(atShuffleEnd, 'a', 'off', true)).toBe(false);
  });

  it('reports next for repeat-all and not for repeat-one at the end', () => {
    expect(mediaSessionHasNext(queue(['a'], 0), 'a', 'all', false)).toBe(true);
    expect(mediaSessionHasNext(queue(['a'], 0), 'a', 'one', false)).toBe(false);
  });

  it('falls back to the visible index when the shuffle order is unusable', () => {
    const invalid = queue(['a', 'b'], 0, ['a'], 0);
    expect(mediaSessionHasNext(invalid, 'a', 'off', true)).toBe(true);
  });
});

describe('albumArtistFor', () => {
  const track = (overrides: Partial<Track> = {}): Track => ({
    title: 'Song',
    artists: [
      {
        name: 'Track Artist',
        roles: [],
        source: { provider: 'test', id: '1' },
      },
    ],
    source: { provider: 'test', id: 't' },
    ...overrides,
  });

  it('prefers album artists and joins multiple names', () => {
    expect(
      albumArtistFor(
        track({
          album: {
            title: 'Album',
            artists: [
              { name: 'Album One', source: { provider: 'test', id: 'a1' } },
              { name: 'Album Two', source: { provider: 'test', id: 'a2' } },
            ],
            source: { provider: 'test', id: 'al' },
          },
        }),
      ),
    ).toBe('Album One, Album Two');
  });

  it('falls back to track artists when the album has none', () => {
    expect(albumArtistFor(track())).toBe('Track Artist');
  });
});

describe('mediaSessionDurationMs', () => {
  it('uses the live duration first and the track duration as fallback', () => {
    expect(mediaSessionDurationMs(123.4, 99900)).toBe(123400);
    expect(mediaSessionDurationMs(0, 123400)).toBe(123400);
    expect(mediaSessionDurationMs(Number.NaN, undefined)).toBe(0);
  });
});

describe('mediaSessionHasPrevious', () => {
  it('uses the visible index when shuffle is disabled', () => {
    expect(
      mediaSessionHasPrevious(queue(['a', 'b', 'c'], 1), 'b', 'off', false),
    ).toBe(true);
    expect(
      mediaSessionHasPrevious(queue(['a', 'b', 'c'], 0), 'a', 'off', false),
    ).toBe(false);
  });

  it('uses the shuffle cursor order instead of the visible list start', () => {
    const shuffled = queue(['a', 'b', 'c'], 2, ['c', 'a', 'b'], 0);
    expect(mediaSessionHasPrevious(shuffled, 'c', 'off', true)).toBe(false);

    const later = queue(['a', 'b', 'c'], 0, ['b', 'c', 'a'], 2);
    expect(mediaSessionHasPrevious(later, 'a', 'off', true)).toBe(true);
  });

  it('reports previous for repeat-all and not for repeat-one at the start', () => {
    expect(mediaSessionHasPrevious(queue(['a'], 0), 'a', 'all', false)).toBe(
      true,
    );
    expect(mediaSessionHasPrevious(queue(['a'], 0), 'a', 'one', false)).toBe(
      false,
    );
  });

  it('falls back to the visible index when the shuffle order is unusable', () => {
    const invalid = queue(['a', 'b'], 1, ['a'], 0);
    expect(mediaSessionHasPrevious(invalid, 'b', 'off', true)).toBe(true);
  });
});
