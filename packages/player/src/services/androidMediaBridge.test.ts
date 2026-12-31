import { describe, expect, it } from 'vitest';

import {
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
