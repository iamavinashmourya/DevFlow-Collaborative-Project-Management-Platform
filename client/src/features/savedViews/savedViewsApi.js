// Keep the provisional transport contract in one adapter. The request function
// is injected from the shared API client (PR #103); no alternate auth or fetch.
export function createSavedViewsApi(request, { organizationId, scope, token }) {
  if (typeof request !== 'function' || !organizationId || !token) {
    throw new Error('A shared API client and authenticated organization are required.');
  }
  const base = '/api/v1/organizations/' + encodeURIComponent(organizationId) + '/saved-views';
  const item = id => base + '/' + encodeURIComponent(id);
  const send = (path, method, signal, body) => request(path, { method, token, signal, body });
  return {
    async list(signal) {
      const data = await send(base + '?type=' + encodeURIComponent(scope), 'GET', signal);
      if (!Array.isArray(data?.views) || data.views.some(view =>
        !view || typeof view.id !== 'string' || !view.id ||
        typeof view.name !== 'string' || view.type !== scope ||
        !['PRIVATE', 'SHARED'].includes(view.visibility))) {
        throw new Error('The server returned an unexpected saved-view list.');
      }
      return data.views;
    },
    create(input, signal) { return send(base, 'POST', signal, { ...input, type: scope }); },
    update(id, input, signal) { return send(item(id), 'PATCH', signal, input); },
    remove(id, signal) { return send(item(id), 'DELETE', signal); }
  };
}

export function errorMessage(error) {
  if (error?.status === 401) return 'Your session has expired. Sign in again.';
  if (error?.status === 403) return 'You do not have permission to perform this action.';
  if (error?.status === 404) return 'This saved view or endpoint is unavailable. Refresh and try again.';
  if (error?.status === 409) return 'This view has changed. Refresh and try again.';
  if (error?.status === 429) return 'Too many requests. Try again shortly.';
  if (error?.status === 400 || error?.status === 422) return 'The server rejected the view. Check the name and filters.';
  return 'Unable to complete the saved-view request. Try again.';
}
