import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { enqueueToast, removeToast, visibleToasts } from './toastQueue.js';

const ToastContext = createContext(null);
const SUCCESS_DURATION_MS = 6000;
const ERROR_DURATION_MS = 10000;

export function useToast() {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error('useToast must be used within a ToastProvider.');
  return notify;
}

function useToastPlacement(viewportRef, toasts) {
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;

    function placeViewport() {
      const focused = document.activeElement;
      if (viewport.contains(focused)) return;

      const target = focused?.getBoundingClientRect?.();
      const { left, right } = viewport.getBoundingClientRect();
      const viewHeight = window.innerHeight;
      if (
        !target ||
        focused === document.body ||
        focused === document.documentElement ||
        target.width === 0 ||
        target.height === 0 ||
        target.right <= left ||
        target.left >= right ||
        target.bottom <= 0 ||
        target.top >= viewHeight
      ) {
        viewport.removeAttribute('data-placement');
        viewport.style.removeProperty('--feedback-focus-space');
        return;
      }

      const above = Math.max(0, target.top);
      const below = Math.max(0, viewHeight - target.bottom);
      const dockAtTop = below < viewport.scrollHeight && above > below;
      viewport.dataset.placement = dockAtTop ? 'top' : 'bottom';
      viewport.style.setProperty('--feedback-focus-space', `${dockAtTop ? above : below}px`);
    }

    let frame = 0;
    const requestFrame = window.requestAnimationFrame?.bind(window) ??
      ((callback) => window.setTimeout(callback, 16));
    const cancelFrame = window.cancelAnimationFrame?.bind(window) ?? window.clearTimeout.bind(window);
    function schedulePlacement() {
      if (frame) return;
      frame = requestFrame(() => {
        frame = 0;
        placeViewport();
      });
    }

    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedulePlacement);
    resizeObserver?.observe(viewport);
    document.addEventListener('focusin', placeViewport);
    document.addEventListener('focusout', schedulePlacement);
    document.addEventListener('scroll', schedulePlacement, { capture: true, passive: true });
    window.addEventListener('resize', schedulePlacement);
    placeViewport();

    return () => {
      resizeObserver?.disconnect();
      document.removeEventListener('focusin', placeViewport);
      document.removeEventListener('focusout', schedulePlacement);
      document.removeEventListener('scroll', schedulePlacement, true);
      window.removeEventListener('resize', schedulePlacement);
      if (frame) cancelFrame(frame);
    };
  }, [viewportRef, toasts]);
}

function Toast({ toast, onRemove }) {
  const { id, variant, title, message } = toast;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [closing, setClosing] = useState(false);
  const elementRef = useRef(null);
  const remainingTime = useRef(variant === 'error' ? ERROR_DURATION_MS : SUCCESS_DURATION_MS);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused || closing) return undefined;
    const started = performance.now();
    const timer = window.setTimeout(() => setClosing(true), remainingTime.current);
    return () => {
      window.clearTimeout(timer);
      remainingTime.current = Math.max(0, remainingTime.current - (performance.now() - started));
    };
  }, [paused, closing]);

  useEffect(() => {
    if (!closing) return undefined;
    const item = elementRef.current;
    const animations = item?.getAnimations?.() ?? [];
    let active = true;
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (active) onRemove(id, item);
    });
    return () => { active = false; };
  }, [closing, id, onRemove]);

  return (
    <li
      ref={elementRef}
      className="feedback-toast"
      data-variant={variant}
      data-closing={closing || undefined}
      onPointerEnter={(event) => { if (event.pointerType !== 'touch') setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setFocused(false);
      }}
    >
      <span className="feedback-icon feedback-toast-icon" aria-hidden="true">{variant === 'error' ? '!' : '✓'}</span>
      <div className="feedback-toast-content">
        {title && <strong>{title}</strong>}
        <p>{message}</p>
      </div>
      <button
        className="feedback-dismiss"
        type="button"
        aria-label={`Dismiss notification: ${title || message}`}
        onClick={() => setClosing(true)}
      >
        <span aria-hidden="true">×</span>
      </button>
    </li>
  );
}

export function ToastProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const nextId = useRef(0);
  const viewportRef = useRef(null);
  const previousFocus = useRef(null);
  const visible = useMemo(() => visibleToasts(queue), [queue]);
  useToastPlacement(viewportRef, visible);

  const notify = useCallback((options) => {
    const id = nextId.current++;
    setQueue((current) => enqueueToast(current, { ...options, id }));
  }, []);

  const handleRemove = useCallback((id, item) => {
    if (item?.contains(document.activeElement)) {
      const nextButton = viewportRef.current?.querySelector(
        '.feedback-toast:not([data-closing]) .feedback-dismiss',
      );
      const fallback = previousFocus.current;
      if (nextButton instanceof HTMLElement && nextButton.isConnected) {
        nextButton.focus();
      } else if (fallback instanceof HTMLElement && fallback.isConnected) {
        fallback.focus();
      } else {
        const main = document.querySelector('main');
        if (main instanceof HTMLElement) {
          const hadTabIndex = main.hasAttribute('tabindex');
          if (!hadTabIndex) main.setAttribute('tabindex', '-1');
          main.focus();
          if (!hadTabIndex) main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
        }
      }
    }
    setQueue((current) => removeToast(current, id));
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="feedback-sr-only" role="status" aria-atomic="false" aria-relevant="additions">
        {visible.filter(({ variant }) => variant === 'success').map(({ id, title, message }) => (
          <div key={id}>{title ? `${title}. ${message}` : message}</div>
        ))}
      </div>
      <div className="feedback-sr-only" role="alert" aria-atomic="false" aria-relevant="additions">
        {visible.filter(({ variant }) => variant === 'error').map(({ id, title, message }) => (
          <div key={id}>{title ? `${title}. ${message}` : message}</div>
        ))}
      </div>
      {visible.length > 0 && (
        <ol
          ref={viewportRef}
          className="feedback-toasts"
          aria-label="Notifications"
          onFocus={(event) => {
            const previous = event.relatedTarget;
            if (previous instanceof HTMLElement && !event.currentTarget.contains(previous)) {
              previousFocus.current = previous;
            }
          }}
        >
          {visible.map((toast) => <Toast key={toast.id} toast={toast} onRemove={handleRemove} />)}
        </ol>
      )}
    </ToastContext.Provider>
  );
}
