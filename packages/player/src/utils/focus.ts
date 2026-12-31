const TEXT_ENTRY_SELECTOR = [
  'input:not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="submit"]):not([type="reset"]):not([type="hidden"])',
  'textarea',
  '[contenteditable="true"]',
].join(', ');

export const isTextEntryElement = (node: Element | null): node is HTMLElement =>
  node instanceof HTMLElement && node.matches(TEXT_ENTRY_SELECTOR);

export const isTextEntryEmpty = (element: Element): boolean => {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    return element.value.length === 0;
  }
  return (element.textContent ?? '').length === 0;
};

export const blurActiveTextEntry = (): boolean => {
  const active = document.activeElement;
  if (!isTextEntryElement(active)) {
    return false;
  }
  active.blur();
  return true;
};
