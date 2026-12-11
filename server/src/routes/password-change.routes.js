import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { passwordChangeController } from '../controllers/password-change.controller.js';

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(1024),
  newPassword: z.string()
    .min(12, 'New password must be at least 12 characters')
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
      message: 'New password must be at most 72 UTF-8 bytes',
    }),
}).strict();

const router = Router();
router.patch('/password', requireAuth, validateRequest({ body: passwordChangeSchema }), passwordChangeController);
export default router;
