import { render, screen } from '@testing-library/react';

import { blurActiveTextEntry } from './focus';

describe('blurActiveTextEntry', () => {
  it('blurs a focused text field and leaves buttons alone', () => {
    render(
      <>
        <input data-testid="input" />
        <button type="button" data-testid="button">
          Button
        </button>
      </>,
    );

    const input = screen.getByTestId('input');
    input.focus();
    expect(document.activeElement).toBe(input);

    expect(blurActiveTextEntry()).toBe(true);
    expect(document.activeElement).not.toBe(input);

    const button = screen.getByTestId('button');
    button.focus();
    expect(blurActiveTextEntry()).toBe(false);
    expect(button).toHaveFocus();
  });
});
