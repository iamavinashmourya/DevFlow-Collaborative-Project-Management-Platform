import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../ui/feedback/ConfirmDialog.jsx';
import { useToast } from '../ui/feedback/ToastProvider.jsx';

export default function FeedbackPreview() {
  const notify = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [hasSample, setHasSample] = useState(true);
  const restoreFocusRef = useRef(null);

  function removeSample() {
    setHasSample(false);
    setConfirmOpen(false);
    notify({ title: 'Sample removed', message: 'You can restore it from this preview.' });
  }

  return (
    <main className="shell feedback-preview">
      <nav className="nav" aria-label="Feedback preview navigation">
        <Link className="brand feedback-link" to="/">◈ DevFlow</Link>
        <Link to="/projects">Projects</Link>
      </nav>
      <header className="feedback-preview-heading">
        <p className="eyebrow">SHARED UI</p>
        <h1>Notifications & confirmation</h1>
        <p>Preview accessible success and error messages and a destructive-action confirmation.</p>
      </header>
      <section className="feedback-preview-grid">
        <article className="feedback-preview-card">
          <h2>Toast notifications</h2>
          <p>Notifications announce through a screen-reader live region. Success and error messages expire, pause while hovered or focused, and are capped to a bounded queue.</p>
          <div className="feedback-dialog-actions">
            <button className="feedback-button" type="button" onClick={() => notify({ title: 'Saved', message: 'Your changes were saved.' })}>Show success</button>
            <button className="feedback-button" type="button" onClick={() => notify({ variant: 'error', title: 'Could not save', message: 'Please try again.' })}>Show error</button>
          </div>
        </article>
        <article className="feedback-preview-card">
          <h2>Confirmation dialog</h2>
          <p>{hasSample ? 'A sample project is available for this preview.' : 'The sample project was removed.'}</p>
          <div className="feedback-dialog-actions">
            {hasSample ? (
              <button ref={restoreFocusRef} className="feedback-button feedback-button-danger" type="button" onClick={() => setConfirmOpen(true)}>Remove sample</button>
            ) : (
              <button className="feedback-button" type="button" onClick={() => { setHasSample(true); notify({ title: 'Restored', message: 'The sample project is available again.' }); }}>Restore sample</button>
            )}
          </div>
        </article>
      </section>
      <ConfirmDialog
        open={confirmOpen}
        title="Remove sample project?"
        description="This only changes the local preview. No real project data will be deleted."
        confirmLabel="Remove sample"
        cancelLabel="Keep sample"
        fallbackFocusRef={restoreFocusRef}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={removeSample}
      />
    </main>
  );
}
