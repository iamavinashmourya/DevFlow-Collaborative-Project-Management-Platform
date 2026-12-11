import jwt from 'jsonwebtoken';
import { prisma as defaultPrisma } from '../config/database.js';
import { sendError } from '../utils/api-response.js';

const MIN_JWT_SECRET_LENGTH = 32;

function unauthorized(req, res, message = 'Authentication required') {
  const requestId = req?.id || res?.locals?.requestId || null;
  return sendError(res, {
    statusCode: 401,
    code: 'UNAUTHENTICATED',
    message,
    requestId,
  });
}

/**
 * Shared auth for protected routes: HS256, mandatory exp, canonical sub,
 * current database user, and no authorization based on token org context.
 */
export function createRequireAuth({ db = defaultPrisma, getSecret = () => process.env.JWT_SECRET } = {}) {
  return async function requireAuth(req, res, next) {
    const authorization = req.headers.authorization || '';
    const match = authorization.match(/^Bearer\s+(\S+)$/i);
    if (!match) return unauthorized(req, res);

    const secret = getSecret();
    if (typeof secret !== 'string' || secret.length < MIN_JWT_SECRET_LENGTH) {
      const error = new Error('Server authentication is not configured with a sufficiently strong secret');
      error.statusCode = 500;
      return next(error);
    }

    let payload;
    try {
      payload = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
    } catch {
      return unauthorized(req, res, 'Invalid or expired authentication token');
    }

    if (!payload || typeof payload !== 'object' ||
        typeof payload.sub !== 'string' || payload.sub.trim().length === 0 ||
        !Number.isInteger(payload.exp)) {
      return unauthorized(req, res, 'Invalid or expired authentication token');
    }

    try {
      const user = await db.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.isActive === false) {
        return unauthorized(
          req,
          res,
          user ? 'This account has been deactivated' : 'Invalid or expired authentication token'
        );
      }
      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        ...(typeof payload.orgId === 'string' && payload.orgId.trim().length > 0
          ? { organizationId: payload.orgId }
          : {})
      };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export const requireAuth = createRequireAuth();
