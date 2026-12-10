import { prisma as defaultPrisma } from '../config/database.js';
import { createHttpError } from '../utils/http-error.js';

export function createWorkspaceService(prisma = defaultPrisma) {
  async function createProjectForUser(userId, { organizationId, name, description }) {
    if (typeof userId !== 'string' || userId.trim().length === 0) {
      throw createHttpError(401, 'UNAUTHENTICATED', 'Authentication required');
    }

    const membership = await prisma.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
      select: { id: true },
    });

    if (!membership) {
      throw createHttpError(403, 'FORBIDDEN', 'You do not have access to this organization');
    }

    return prisma.project.create({
      data: {
        organizationId,
        name: name.trim(),
        description: description?.trim() || null,
      },
      select: {
        id: true,
        organizationId: true,
        name: true,
        description: true,
        status: true,
        createdAt: true,
      },
    });
  }

  return { createProjectForUser };
}

const workspaceService = createWorkspaceService();
export const createProjectForUser = (userId, input) => workspaceService.createProjectForUser(userId, input);
