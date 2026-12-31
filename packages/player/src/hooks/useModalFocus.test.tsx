import { fireEvent, render, screen } from '@testing-library/react';
import { FC, useRef, useState } from 'react';

import { useModalFocus } from './useModalFocus';

const SheetHarness: FC = () => {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(open, panelRef);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open sheet
      </button>
      {open && (
        <div ref={panelRef} role="dialog" aria-modal="true" tabIndex={-1}>
          <button type="button" onClick={() => setOpen(false)}>
            First
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            Last
          </button>
        </div>
      )}
    </div>
  );
};

const ClosableSheetHarness: FC<{ onClose: () => void }> = ({ onClose }) => {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(open, panelRef, () => {
    onClose();
    setOpen(false);
  });

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open sheet
      </button>
      {open && (
        <div ref={panelRef} role="dialog" aria-modal="true" tabIndex={-1}>
          <button type="button">Inside</button>
        </div>
      )}
    </div>
  );
};

const NestedSheetsHarness: FC<{
  onLowerClose: () => void;
  onTopClose: () => void;
}> = ({ onLowerClose, onTopClose }) => {
  const lowerRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  useModalFocus(true, lowerRef, onLowerClose);
  useModalFocus(true, topRef, onTopClose);
  return (
    <>
      <div ref={lowerRef} role="dialog" aria-modal="true" tabIndex={-1}>
        <button type="button">Lower button</button>
      </div>
      <div ref={topRef} role="dialog" aria-modal="true" tabIndex={-1}>
        <button type="button">Top button</button>
      </div>
    </>
  );
};

describe('useModalFocus', () => {
  it('focuses the open sheet, traps Tab, and restores focus on close', () => {
    render(<SheetHarness />);
    const trigger = screen.getByRole('button', { name: 'Open sheet' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveFocus();

    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();

    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.click(first);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes on Escape and restores focus to the trigger', () => {
    const onClose = vi.fn();
    render(<ClosableSheetHarness onClose={onClose} />);
    const trigger = screen.getByRole('button', { name: 'Open sheet' });
    trigger.focus();
    fireEvent.click(trigger);

    expect(screen.getByRole('dialog')).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('only lets the topmost sheet handle Escape and pull focus back', () => {
    const onLowerClose = vi.fn();
    const onTopClose = vi.fn();
    render(
      <NestedSheetsHarness
        onLowerClose={onLowerClose}
        onTopClose={onTopClose}
      />,
    );

    const topDialog = screen.getAllByRole('dialog')[1];
    expect(topDialog).toHaveFocus();

    const lowerButton = screen.getByRole('button', { name: 'Lower button' });
    lowerButton.focus();
    expect(topDialog).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onTopClose).toHaveBeenCalledTimes(1);
    expect(onLowerClose).not.toHaveBeenCalled();
  });
});
