import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { KeypadNavigation } from './KeypadNavigation';

const rectAt = (left: number, top = 0): DOMRect => ({
  x: left,
  y: top,
  left,
  top,
  right: left + 40,
  bottom: top + 40,
  width: 40,
  height: 40,
  toJSON: () => ({}),
});

const mockRect = (element: HTMLElement, left: number, top = 0) => {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(rectAt(left, top));
};

const android = () =>
  vi
    .spyOn(navigator, 'userAgent', 'get')
    .mockReturnValue('Mozilla/5.0 (Linux; Android 11; KYF42 Build/RP1A; wv)');

describe('KeypadNavigation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as unknown as { __NUCLEAR_BACK__?: () => boolean })
      .__NUCLEAR_BACK__;
    document.documentElement.removeAttribute('data-keypad-nav');
  });

  it('moves focus inside the topmost dialog only', async () => {
    android();
    const user = userEvent.setup();
    render(
      <>
        <div role="dialog" aria-modal="true" tabIndex={-1}>
          <button type="button">Lower</button>
        </div>
        <div role="dialog" aria-modal="true" tabIndex={-1}>
          <button type="button">Left</button>
          <button type="button">Right</button>
        </div>
        <KeypadNavigation />
      </>,
    );

    const buttons = screen.getAllByRole('button');
    buttons.forEach((button, index) => {
      mockRect(button, index * 100);
    });

    const left = screen.getByRole('button', { name: 'Left' });
    const right = screen.getByRole('button', { name: 'Right' });
    left.focus();
    await user.keyboard('{ArrowRight}');

    expect(right).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Lower' })).not.toHaveFocus();
  });

  it('starts on the first control when the dialog container has focus', async () => {
    android();
    const user = userEvent.setup();
    render(
      <>
        <div role="dialog" aria-modal="true" tabIndex={-1}>
          <button type="button">First</button>
          <button type="button">Second</button>
        </div>
        <KeypadNavigation />
      </>,
    );
    const dialog = screen.getByRole('dialog');
    const first = screen.getByRole('button', { name: 'First' });
    const second = screen.getByRole('button', { name: 'Second' });
    mockRect(dialog, 0, 0);
    mockRect(first, 0);
    mockRect(second, 120);
    dialog.focus();

    await user.keyboard('{ArrowRight}');
    expect(first).toHaveFocus();
  });

  it('walks to controls below the viewport and scrolls them into view', async () => {
    android();
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Top</button>
        <button type="button">Bottom</button>
        <KeypadNavigation />
      </>,
    );
    const top = screen.getByRole('button', { name: 'Top' });
    const bottom = screen.getByRole('button', { name: 'Bottom' });
    mockRect(top, 0, 10);
    mockRect(bottom, 0, 1400);
    const scrollIntoView = vi.fn();
    bottom.scrollIntoView = scrollIntoView;
    top.focus();

    await user.keyboard('{ArrowDown}');
    expect(bottom).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it('activates the focused button with Enter exactly once', async () => {
    android();
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <>
        <button type="button" onClick={onClick}>
          Play
        </button>
        <KeypadNavigation />
      </>,
    );
    const button = screen.getByRole('button', { name: 'Play' });
    mockRect(button, 0);
    button.focus();

    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(document.documentElement.getAttribute('data-keypad-nav')).toBe(
      'true',
    );
  });

  it('routes Clear/Backspace on an empty field and Escape to back', async () => {
    android();
    const user = userEvent.setup();
    const back = vi.fn(() => true);
    (
      window as unknown as { __NUCLEAR_BACK__?: () => boolean }
    ).__NUCLEAR_BACK__ = back;
    render(
      <>
        <input data-testid="empty" />
        <KeypadNavigation />
      </>,
    );
    const input = screen.getByTestId('empty');
    input.focus();

    await user.keyboard('{Backspace}');
    expect(back).toHaveBeenCalledTimes(1);

    input.focus();
    await user.keyboard('{Escape}');
    expect(back).toHaveBeenCalledTimes(2);
  });

  it('keeps typing in a non-empty text field and allows Escape to clear search', async () => {
    android();
    const user = userEvent.setup();
    const back = vi.fn(() => true);
    (
      window as unknown as { __NUCLEAR_BACK__?: () => boolean }
    ).__NUCLEAR_BACK__ = back;
    render(
      <>
        <input data-testid="search-box" defaultValue="nir" />
        <KeypadNavigation />
      </>,
    );
    const input = screen.getByTestId('search-box');
    input.focus();
    await user.keyboard('{Backspace}');
    expect(input).toHaveValue('ni');
    expect(back).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    // The search box owns the first Escape while it has text.
    expect(back).not.toHaveBeenCalled();
  });

  it('focuses the search box and seeds the first digit from the keypad', async () => {
    android();
    const user = userEvent.setup();
    render(
      <>
        <input data-testid="search-box" defaultValue="" />
        <KeypadNavigation />
      </>,
    );
    const input = screen.getByTestId('search-box') as HTMLInputElement;

    await user.keyboard('4');
    expect(input).toHaveFocus();
    expect(input.value).toBe('4');
    expect(document.documentElement.getAttribute('data-keypad-nav')).toBe(
      'true',
    );
  });
});
