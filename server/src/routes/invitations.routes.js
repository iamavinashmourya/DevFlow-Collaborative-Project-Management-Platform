import {Router} from 'express';
import {z} from 'zod';
import {acceptInvitation} from '../controllers/invitation.controller.js';
import {requireAuth} from '../middleware/require-auth.js';
import {validateRequest} from '../middleware/validate-request.js';
const router=Router();
router.post('/accept',requireAuth,validateRequest({body:z.object({token:z.string().regex(/^[a-f0-9]{64}$/i)}).strict()}),acceptInvitation);
export default router;
