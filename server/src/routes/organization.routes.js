import { Router } from 'express';
import { createOrganization, inviteTeammate, listMyOrganizations, removeOrganizationMemberController } from '../controllers/organization.controller.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { z } from 'zod';

const router = Router();

router.get('/', requireAuth, listMyOrganizations);
router.post('/', requireAuth, validateRequest({ body: z.object({ name: z.string().trim().min(1).max(100) }).strict() }), createOrganization);
router.post('/:organizationId/invitations', requireAuth, validateRequest({
  params: z.object({ organizationId: z.string().uuid() }),
  body: z.object({ email: z.string().trim().email().max(254) }).strict(),
}), inviteTeammate);

const removeMemberParamsSchema = z.object({
  organizationId: z.string().uuid('organizationId must be a valid UUID'),
  userId: z.string().uuid('userId must be a valid UUID'),
});

router.delete(
  '/:organizationId/members/:userId',
  requireAuth,
  validateRequest({ params: removeMemberParamsSchema }),
  removeOrganizationMemberController,
);

export default router;
