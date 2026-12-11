import { passwordChangeService as defaultService } from '../services/password-change.service.js';
import { sendSuccess } from '../utils/api-response.js';

export function createPasswordChangeController(service = defaultService) {
  return async function changePassword(req, res, next) {
    try {
      const data = await service({
        userId: req.user.id,
        currentPassword: req.validated.body.currentPassword,
        newPassword: req.validated.body.newPassword,
      });
      return sendSuccess(res, { message: 'Password changed successfully', data });
    } catch (error) {
      return next(error);
    }
  };
}

export const passwordChangeController = createPasswordChangeController();
