import { useId, useLayoutEffect, useRef } from 'react';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  fallbackFocusRef,
  onConfirm,
  onCancel,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    const active = document.activeElement;
    const trigger = active instanceof HTMLElement && active !== document.body ? active : null;
    dialog.showModal();
    cancelRef.current?.focus();

    return () => {
      if (dialog.open) dialog.close();
      queueMicrotask(() => {
        const focused = document.activeElement;
        const focusMovedElsewhere = focused instanceof HTMLElement &&
          focused !== document.body && focused !== trigger && !dialog.contains(focused);
        if (dialog.open || focusMovedElsewhere) return;
        if (trigger?.isConnected) trigger.focus();
        if (!trigger || document.activeElement !== trigger) fallbackFocusRef?.current?.focus();
      });
    };
  }, [fallbackFocusRef, open]);

  function wrapTab(event) {
    if (event.key !== 'Tab') return;
    const first = cancelRef.current;
    const last = confirmRef.current;
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="feedback-dialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onKeyDown={wrapTab}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <span className="feedback-icon feedback-dialog-icon" aria-hidden="true">!</span>
      <h2 id={titleId}>{title}</h2>
      {description && <p id={descriptionId}>{description}</p>}
      <div className="feedback-dialog-actions">
        <button ref={cancelRef} type="button" className="feedback-button" onClick={onCancel}>{cancelLabel}</button>
        <button ref={confirmRef} type="button" className="feedback-button feedback-button-danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
