import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog.jsx';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function DialogHarness() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  return (
    <main>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>Delete project</button>
      <ConfirmDialog
        open={open}
        title="Delete this project?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        fallbackFocusRef={triggerRef}
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </main>
  );
}

describe('ConfirmDialog', () => {
  it('moves focus into the dialog, supports cancellation and restores trigger focus', async () => {
    render(<DialogHarness />);
    const trigger = screen.getByRole('button', { name: 'Delete project' });
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Delete this project?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('keeps keyboard focus inside the dialog when tabbing past the last action', () => {
    render(<DialogHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete project' }));
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const confirm = screen.getByRole('button', { name: 'Delete' });
    confirm.focus();
    fireEvent.keyDown(confirm, { key: 'Tab' });
    expect(cancel).toHaveFocus();
  });
});
