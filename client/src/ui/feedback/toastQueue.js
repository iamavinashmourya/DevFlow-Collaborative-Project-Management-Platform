const MAX_VISIBLE_TOASTS = 3;
const MAX_QUEUED_TOASTS = 20;

export function enqueueToast(queue, { id, variant = 'success', title = '', message } = {}) {
  const normalizedTitle = typeof title === 'string' ? title.trim() : '';
  const normalizedMessage = typeof message === 'string' ? message.trim() : '';
  if (!normalizedMessage) return queue;

  const normalizedVariant = variant === 'error' ? 'error' : 'success';
  const toast = { id, variant: normalizedVariant, title: normalizedTitle, message: normalizedMessage };
  const duplicate = queue.some((item) => (
    item.variant === toast.variant &&
    item.title === toast.title &&
    item.message === toast.message
  ));
  if (duplicate) return queue;

  if (queue.length < MAX_QUEUED_TOASTS) return [...queue, toast];
  // Preserve currently visible notifications and evict the oldest waiting item.
  return [
    ...queue.slice(0, MAX_VISIBLE_TOASTS),
    ...queue.slice(MAX_VISIBLE_TOASTS + 1),
    toast,
  ];
}

export function removeToast(queue, id) {
  return queue.filter((toast) => toast.id !== id);
}

export function visibleToasts(queue) {
  return queue.slice(0, MAX_VISIBLE_TOASTS);
}

export const toastQueueLimits = Object.freeze({
  visible: MAX_VISIBLE_TOASTS,
  total: MAX_QUEUED_TOASTS,
});
