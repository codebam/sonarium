import { FC, useEffect } from 'react';

import { getTopmostDialog } from '../services/dialogFocus';
import { playbackManager } from '../services/playback';
import { playbackSettings } from '../services/playbackSettings';
import {
  pickSpatialTarget,
  type Box,
  type FocusDirection,
} from '../services/spatialNav';
import { useQueueStore } from '../stores/queue/queueStore';
import { blurActiveTextEntry, isTextEntryEmpty } from '../utils/focus';
import {
  directionForKey,
  isActivationKey,
  isBackKey,
  isMediaKey,
  isSearchSeedKey,
} from '../utils/keypad';
import { isAndroidRuntime } from '../utils/runtime';

// hardware keypad support, requested by @jecka22lr
// Android phones with a physical keypad (PonyDroidOS KYF42, Cat S22, Unihertz,
// QWERTY) send real keydown events, so focus movement and transport keys are
// handled here instead of relying on touch-only navigation.

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const TEXT_ENTRY_SELECTOR =
  'input:not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="submit"]):not([type="reset"]):not([type="hidden"]), textarea, select, [contenteditable="true"]';

const CLICKABLE_SELECTOR = [
  'button',
  'a[href]',
  'summary',
  'input[type="button"]',
  'input[type="submit"]',
  'input[type="checkbox"]',
  'input[type="radio"]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
].join(', ');

const SEARCH_INPUT_SELECTOR = '[data-testid="search-box"]';

const VOLUME_STEP = 0.05;

const isVisible = (element: HTMLElement): boolean => {
  if (element.closest('[aria-hidden="true"], [inert], [hidden]')) {
    return false;
  }
  const checkVisibility = (
    element as HTMLElement & { checkVisibility?: () => boolean }
  ).checkVisibility;
  if (typeof checkVisibility === 'function') {
    if (!checkVisibility.call(element)) {
      return false;
    }
  } else {
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const getFocusableCandidates = (): Array<{
  item: HTMLElement;
  box: Box;
}> => {
  const candidates: Array<{ item: HTMLElement; box: Box }> = [];
  // Keep arrows inside the topmost open dialog/sheet instead of jumping
  // behind it or into a lower sheet.
  const scope = getTopmostDialog() ?? document;
  scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR).forEach((element) => {
    if (!isVisible(element)) {
      return;
    }
    const rect = element.getBoundingClientRect();
    // Keep off-screen rows in the candidate list: focusing one scrolls it
    // into view, so a keypad can walk the whole scroll container instead of
    // wrapping at the viewport edge.
    candidates.push({ item: element, box: rect });
  });
  return candidates;
};

const activeFocusableBox = (): Box | null => {
  const active = document.activeElement;
  if (
    !(active instanceof HTMLElement) ||
    active === document.body ||
    active === document.documentElement ||
    !active.matches(FOCUSABLE_SELECTOR) ||
    !isVisible(active)
  ) {
    return null;
  }
  return active.getBoundingClientRect();
};

const focusSpatial = (direction: FocusDirection): boolean => {
  const active = document.activeElement;
  const target = pickSpatialTarget(
    activeFocusableBox(),
    getFocusableCandidates(),
    direction,
  );
  if (!target || target === active) {
    return false;
  }
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return document.activeElement === target;
};

const focusFirstFocusable = (): boolean => {
  const candidates = getFocusableCandidates();
  const first = candidates[0]?.item;
  if (!first) {
    return false;
  }
  first.focus({ preventScroll: true });
  first.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return document.activeElement === first;
};

const activateFocused = (): boolean => {
  const active = document.activeElement;
  if (
    !(active instanceof HTMLElement) ||
    !active.matches(CLICKABLE_SELECTOR) ||
    !isVisible(active)
  ) {
    return false;
  }
  if (
    (active as HTMLButtonElement).disabled ||
    active.getAttribute('aria-disabled') === 'true'
  ) {
    return false;
  }
  active.click();
  return true;
};

const focusSearchWithDigit = (digit: string): boolean => {
  if (getTopmostDialog()) {
    return false;
  }
  const input = document.querySelector<HTMLInputElement>(SEARCH_INPUT_SELECTOR);
  if (!input || input.disabled || input.readOnly) {
    return false;
  }
  input.focus({ preventScroll: true });
  // Seed the first digit through the native setter so React's controlled
  // input sees the change. Later digits land in the focused input and go
  // through the active T9/IME just like typing in the search box.
  const nextValue = `${input.value}${digit}`;
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  )?.set;
  if (setter) {
    setter.call(input, nextValue);
  } else {
    input.value = nextValue;
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const end = nextValue.length;
  try {
    input.setSelectionRange(end, end);
  } catch {
    // Some input types have no selection API.
  }
  return true;
};

const handleMediaKey = (key: string): boolean => {
  if (!isMediaKey(key)) {
    return false;
  }
  switch (key) {
    case 'MediaPlayPause':
    case 'Play':
    case 'Pause':
      playbackManager.toggle();
      return true;
    case 'MediaTrackNext':
      useQueueStore.getState().goToNext();
      return true;
    case 'MediaTrackPrevious':
      useQueueStore.getState().goToPrevious();
      return true;
    case 'AudioVolumeUp':
      void playbackSettings.setVolume(
        Math.min(1, playbackSettings.volume + VOLUME_STEP),
      );
      return true;
    case 'AudioVolumeDown':
      void playbackSettings.setVolume(
        Math.max(0, playbackSettings.volume - VOLUME_STEP),
      );
      return true;
    case 'AudioVolumeMute':
      void playbackSettings.setMuted(!playbackSettings.muted);
      return true;
    default:
      return false;
  }
};

const runBack = (): boolean => {
  const back = (window as unknown as { __NUCLEAR_BACK__?: () => boolean })
    .__NUCLEAR_BACK__;
  if (back?.()) {
    return true;
  }
  return blurActiveTextEntry();
};

const markKeypadUse = (): void => {
  document.documentElement.setAttribute('data-keypad-nav', 'true');
};

export const KeypadNavigation: FC = () => {
  const enabled =
    isAndroidRuntime() ||
    document.documentElement.getAttribute('data-keypad') === 'true';

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      if (handleMediaKey(event.key)) {
        markKeypadUse();
        event.preventDefault();
        return;
      }

      const target = event.target;
      const inTextEntry =
        target instanceof HTMLElement &&
        target.closest(TEXT_ENTRY_SELECTOR) !== null;
      const active = document.activeElement;
      const activeTextEntry =
        active instanceof HTMLElement && active.closest(TEXT_ENTRY_SELECTOR);

      if (inTextEntry || activeTextEntry) {
        if (event.key === 'Escape') {
          // Let the search box clear a non-empty query on the first Escape,
          // then the next back blurs and leaves the field.
          if (
            active instanceof HTMLInputElement &&
            active.matches(SEARCH_INPUT_SELECTOR) &&
            active.value.length > 0
          ) {
            return;
          }
          markKeypadUse();
          event.preventDefault();
          runBack();
          return;
        }
        if (
          (event.key === 'Backspace' || event.key === 'Delete') &&
          active instanceof HTMLElement &&
          activeTextEntry &&
          isTextEntryEmpty(active) &&
          !event.isComposing
        ) {
          markKeypadUse();
          event.preventDefault();
          runBack();
          return;
        }
        return;
      }

      if (isActivationKey(event.key)) {
        markKeypadUse();
        if (activateFocused()) {
          event.preventDefault();
          return;
        }
        // Enter on an unfocused screen focuses the first control instead of
        // activating something the user cannot see. A focused control that
        // is not clickable (range, select) keeps the key's default behavior.
        if (!activeFocusableBox() && focusFirstFocusable()) {
          event.preventDefault();
        }
        return;
      }

      const direction = directionForKey(event.key);
      if (direction) {
        markKeypadUse();
        if (focusSpatial(direction)) {
          event.preventDefault();
        }
        return;
      }

      if (isBackKey(event.key) || event.key === 'Delete') {
        markKeypadUse();
        if (runBack()) {
          event.preventDefault();
        }
        return;
      }

      if (isSearchSeedKey(event.key)) {
        if (focusSearchWithDigit(event.key)) {
          markKeypadUse();
          event.preventDefault();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [enabled]);

  return null;
};
