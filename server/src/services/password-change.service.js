import bcrypt from 'bcryptjs';
import { prisma as defaultPrisma } from '../config/database.js';

function passwordError(statusCode, message, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

export function createPasswordChangeService({
  db = defaultPrisma,
  compare = bcrypt.compare,
  hash = bcrypt.hash,
  saltRounds = 12,
} = {}) {
  return async function changePassword({ userId, currentPassword, newPassword }) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, isActive: true },
    });
    if (!user || user.isActive === false) {
      throw passwordError(401, 'Authentication required', 'UNAUTHENTICATED');
    }
    if (!(await compare(currentPassword, user.passwordHash))) {
      throw passwordError(400, 'Current password is incorrect', 'CURRENT_PASSWORD_INVALID');
    }
    if (await compare(newPassword, user.passwordHash)) {
      throw passwordError(400, 'New password must be different from the current password', 'PASSWORD_REUSE');
    }
    const passwordHash = await hash(newPassword, saltRounds);
    const updated = await db.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash, isActive: true },
      data: { passwordHash },
    });
    if (updated.count !== 1) {
      throw passwordError(409, 'Password changed before this request completed; please try again', 'PASSWORD_CONFLICT');
    }
    return { passwordChanged: true };
  };
}

export const passwordChangeService = createPasswordChangeService();
