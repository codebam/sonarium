export type KeypadDirection = 'up' | 'down' | 'left' | 'right';

const ARROW_DIRECTIONS: Record<string, KeypadDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  // Some hardware keyboards report the key names instead of browser keys.
  Up: 'up',
  Down: 'down',
  Left: 'left',
  Right: 'right',
};

export const directionForKey = (key: string): KeypadDirection | null =>
  ARROW_DIRECTIONS[key] ?? null;

export const isActivationKey = (key: string): boolean =>
  key === 'Enter' || key === 'Select' || key === 'Accept';

export const isBackKey = (key: string): boolean =>
  key === 'Escape' || key === 'Backspace' || key === 'GoBack';

export const isSearchSeedKey = (key: string): boolean => /^[0-9]$/.test(key);

export const isMediaKey = (key: string): boolean =>
  key === 'MediaPlayPause' ||
  key === 'Play' ||
  key === 'Pause' ||
  key === 'MediaTrackNext' ||
  key === 'MediaTrackPrevious' ||
  key === 'AudioVolumeUp' ||
  key === 'AudioVolumeDown' ||
  key === 'AudioVolumeMute';
