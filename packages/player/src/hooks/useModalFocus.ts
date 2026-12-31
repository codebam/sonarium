import { RefObject, useEffect, useRef } from 'react';

import { getTopmostDialog, isTopmostDialog } from '../services/dialogFocus';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const focusableIn = (container: HTMLElement): HTMLElement[] =>
  Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((element) => {
    if (element.closest('[hidden], [inert], [aria-hidden="true"]')) {
      return false;
    }
    const style = window.getComputedStyle(element);
    return (
      element.tabIndex >= 0 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden'
    );
  });

/**
 * Moves focus into a custom mobile sheet while it is open, keeps Tab inside,
 * closes it on Escape, and restores the previous focus on close. Desktop
 * modals use Headless UI's Dialog focus management; the mobile bottom sheets
 * and the stream picker are hand-built. Only the topmost dialog handles keys
 * so nested sheets do not fight over focus or close together.
 */
export const useModalFocus = (
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose?: () => void,
): void => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const focusContainer = () => container.focus({ preventScroll: true });
    focusContainer();

    const onKeyDown = (event: KeyboardEvent) => {
      if (!isTopmostDialog(container)) {
        return;
      }
      if (event.key === 'Escape') {
        if (event.defaultPrevented || !onCloseRef.current) {
          return;
        }
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const focusable = focusableIn(container);
      if (focusable.length === 0) {
        event.preventDefault();
        focusContainer();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const activeInside = active instanceof Node && container.contains(active);
      if (!activeInside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && (active === first || active === container)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!isTopmostDialog(container)) {
        return;
      }
      const target = event.target;
      if (target instanceof Node && container.contains(target)) {
        return;
      }
      focusContainer();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      if (!previouslyFocused?.isConnected) {
        return;
      }
      const topmost = getTopmostDialog();
      if (!topmost || topmost.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open, containerRef]);
};
