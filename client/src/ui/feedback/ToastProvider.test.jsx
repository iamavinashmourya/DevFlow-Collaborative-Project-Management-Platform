import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider, useToast } from './ToastProvider.jsx';

afterEach(() => cleanup());

function ToastHarness() {
  const notify = useToast();
  return (
    <main>
      <button type="button" onClick={() => notify({ title: 'Saved', message: 'Profile updated.' })}>Notify success</button>
      <button type="button" onClick={() => notify({ variant: 'error', title: 'Failed', message: 'Try again.' })}>Notify error</button>
    </main>
  );
}

describe('ToastProvider', () => {
  it('announces success and error messages and renders dismiss controls', () => {
    render(<ToastProvider><ToastHarness /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Notify success' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saved. Profile updated.');
    expect(screen.getByRole('button', { name: 'Dismiss notification: Saved' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Notify error' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Failed. Try again.');
  });

  it('rejects use outside the provider', () => {
    function InvalidConsumer() { useToast(); return null; }
    expect(() => render(<InvalidConsumer />)).toThrow(/ToastProvider/);
  });
});
