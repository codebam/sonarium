import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { KeypadNavigation } from './KeypadNavigation';

const rectAt = (left: number): DOMRect => ({
  x: left,
  y: 0,
  left,
  top: 0,
  right: left + 40,
  bottom: 40,
  width: 40,
  height: 40,
  toJSON: () => ({}),
});

describe('KeypadNavigation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('moves focus inside the topmost dialog only', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 13)',
    );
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
      vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(
        rectAt(index * 100),
      );
    });

    const left = screen.getByRole('button', { name: 'Left' });
    const right = screen.getByRole('button', { name: 'Right' });
    left.focus();
    await user.keyboard('{ArrowRight}');

    expect(right).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Lower' })).not.toHaveFocus();
  });
});
