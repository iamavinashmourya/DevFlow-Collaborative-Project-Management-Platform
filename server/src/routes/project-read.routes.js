import { Router } from 'express';
import { z } from 'zod';
import { createActivityController } from '../controllers/activity.controller.js';
import { createProjectReadController } from '../controllers/project-read.controller.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';

const projectParamsSchema = z.object({ projectId: z.string().uuid() }).strict();
const activityQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  taskId: z.string().uuid().optional(),
}).strict();

export function createProjectReadRouter({
  service,
  activityService,
  authenticate = requireAuth,
} = {}) {
  const router = Router();
  const controller = createProjectReadController(service);
  const activityController = createActivityController(activityService);

  router.get(
    '/:projectId',
    authenticate,
    validateRequest({ params: projectParamsSchema }),
    controller.get,
  );

  router.get(
    '/:projectId/activities',
    authenticate,
    validateRequest({ params: projectParamsSchema, query: activityQuerySchema }),
    activityController.list,
  );

  return router;
}

export default createProjectReadRouter();
