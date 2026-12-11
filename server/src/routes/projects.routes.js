import {Router} from 'express';
import {z} from 'zod';
import {createWorkspaceProject} from '../controllers/workspace.controller.js';
import {requireAuth} from '../middleware/require-auth.js';
import {validateRequest} from '../middleware/validate-request.js';
const router=Router();
router.post('/',requireAuth,validateRequest({body:z.object({
 organizationId:z.string().uuid(),name:z.string().trim().min(1).max(120),description:z.string().trim().max(500).optional(),
}).strict()}),createWorkspaceProject);
export default router;
