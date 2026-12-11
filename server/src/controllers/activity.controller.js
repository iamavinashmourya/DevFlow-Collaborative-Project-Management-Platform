import { listProjectActivities } from '../services/activity.service.js';
import { sendSuccess } from '../utils/api-response.js';
import { createPaginatedResult, parsePagination } from '../utils/pagination.js';

export function createActivityController(
  service = { listProjectActivities: (...args) => listProjectActivities(...args) },
) {
  return {
    async list(req, res, next) {
      try {
        const query = req.validated?.query ?? req.query;
        const { page, limit, skip, take } = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
        const result = await service.listProjectActivities({
          projectId: req.validated?.params?.projectId ?? req.params.projectId,
          userId: req.user.id,
          taskId: query.taskId,
          skip,
          take,
        });
        return sendSuccess(res, {
          message: 'Activity fetched',
          data: createPaginatedResult(result.items, { page, limit, total: result.total }),
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}
