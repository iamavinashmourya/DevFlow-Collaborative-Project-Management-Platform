import { apiRequest } from '../../lib/api.js';
import { filterEventsByTask } from './activityFormatters.js';

export const DEFAULT_ACTIVITY_LIMIT = 20;

/**
 * Fetches paginated project activity events from `/api/v1/projects/:projectId/activities`
 * and filters them to the requested task on the client.
 */
export async function fetchProjectTaskActivity({
  projectId,
  taskId,
  page = 1,
  limit = DEFAULT_ACTIVITY_LIMIT,
  signal,
  token,
  fetchImpl
} = {}) {
  if (typeof projectId !== 'string' || !projectId.trim()) {
    throw new Error('projectId is required to fetch project activity');
  }

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit)
  });

  const payload = await apiRequest(
    `/projects/${encodeURIComponent(projectId.trim())}/activities?${params.toString()}`,
    {
      method: 'GET',
      signal,
      token,
      fetchImpl
    }
  );

  const data = payload?.data || {};
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items = filterEventsByTask(rawItems, taskId);
  const pagination = data.pagination || {
    page,
    limit,
    total: items.length,
    totalPages: items.length > 0 ? 1 : 0,
    hasNextPage: false,
    hasPrevPage: page > 1
  };

  return { items, pagination };
}
