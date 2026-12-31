const DIALOG_SELECTOR = '[role="dialog"]';

const isRendered = (element: HTMLElement): boolean => {
  if (element.hidden) {
    return false;
  }
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) {
    return false;
  }
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
};

export const getTopmostDialog = (): HTMLElement | null => {
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>(DIALOG_SELECTOR),
  ).filter(isRendered);
  return dialogs[dialogs.length - 1] ?? null;
};

export const isTopmostDialog = (container: HTMLElement): boolean => {
  const topmost = getTopmostDialog();
  return !topmost || topmost === container;
};
