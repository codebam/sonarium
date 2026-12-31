import { useSyncExternalStore } from 'react';

import { useSettingsStore } from '../stores/settingsStore';

const ATTRIBUTES = ['data-performance', 'data-power-save'];

const readAttributeReduced = (): boolean => {
  if (typeof document === 'undefined') {
    return false;
  }
  const root = document.documentElement;
  return (
    root.dataset.performance === 'true' ||
    root.getAttribute('data-power-save') === 'true'
  );
};

// One shared observer for every consumer instead of one MutationObserver per
// mounted hook. The snapshot is a boolean, so React can compare it cheaply.
const listeners = new Set<() => void>();
let observer: MutationObserver | null = null;

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  if (!observer && typeof document !== 'undefined') {
    observer = new MutationObserver(() => {
      listeners.forEach((notify) => notify());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ATTRIBUTES,
    });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && observer) {
      observer.disconnect();
      observer = null;
    }
  };
};

/**
 * True when the app should cut non-essential work (power-save, the user's
 * performance mode, or the auto-applied performance attribute on low-end
 * devices). Reads the performance setting reactively and tracks the
 * data-performance / data-power-save attributes that performanceMode and
 * usePowerSaveMode own.
 */
export const useReducedWorkMode = (): boolean => {
  const performanceMode = useSettingsStore((state) =>
    Boolean(state.getValue('core.appearance.performanceMode')),
  );
  const attributeReduced = useSyncExternalStore(
    subscribe,
    readAttributeReduced,
    () => false,
  );

  return performanceMode || attributeReduced;
};
