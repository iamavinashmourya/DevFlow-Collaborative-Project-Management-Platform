import { prisma as defaultPrisma } from '../config/database.js';
import { createHttpError } from '../utils/http-error.js';

function assertActor(userId) {
  if (typeof userId !== 'string' || userId.trim().length === 0) {
    throw createHttpError(401, 'UNAUTHENTICATED', 'Authentication required');
  }
}

export function projectAccessWhere(projectId, userId) {
  return {
    id: projectId,
    organization: {
      memberships: {
        some: { userId },
      },
    },
  };
}

function projectNotFound() {
  return createHttpError(404, 'PROJECT_NOT_FOUND', 'Project not found');
}

export function createProjectService(prisma = defaultPrisma) {
  async function getProject({ projectId, userId }) {
    assertActor(userId);

    const project = await prisma.project.findFirst({
      where: projectAccessWhere(projectId, userId),
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        organization: {
          select: { id: true, name: true },
        },
      },
    });

    if (!project) throw projectNotFound();
    return project;
  }

  async function updateProjectDetails({ projectId, organizationId, userId, updates }) {
    assertActor(userId);

    try {
      return await prisma.$transaction(async (tx) => {
        // Project visibility and the actor's current organization membership are
        // checked together. A client/JWT organization claim is never authoritative.
        const project = await tx.project.findFirst({
          where: {
            id: projectId,
            ...(organizationId ? { organizationId } : {}),
            organization: { memberships: { some: { userId } } },
          },
          select: {
            id: true,
            organizationId: true,
            name: true,
            description: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            organization: {
              select: {
                memberships: {
                  where: { userId },
                  select: { role: true },
                  take: 1,
                },
              },
            },
            members: {
              where: { userId },
              select: { role: true },
              take: 1,
            },
          },
        });

        // Conceal cross-tenant project existence.
        if (!project) throw projectNotFound();

        const organizationRole = project.organization.memberships[0]?.role;
        const projectRole = project.members[0]?.role;
        const canManageOrganization = ['OWNER', 'ADMIN'].includes(organizationRole);
        const canManageProject = projectRole === 'MANAGER';

        if (!canManageOrganization && !canManageProject) {
          throw createHttpError(
            403,
            'FORBIDDEN',
            'Only organization OWNER/ADMIN or the project manager can update project details',
          );
        }

        const data = {};
        if (updates.name !== undefined) data.name = updates.name;
        if (updates.description !== undefined) data.description = updates.description;
        if (updates.status !== undefined) data.status = updates.status;

        return tx.project.update({
          where: { id: project.id },
          data,
          select: {
            id: true,
            organizationId: true,
            name: true,
            description: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (error?.code === 'P2034') {
        throw createHttpError(
          409,
          'PROJECT_UPDATE_CONFLICT',
          'Project permissions or details changed concurrently; retry the request',
        );
      }
      throw error;
    }
  }

  return { getProject, updateProjectDetails };
}

const projectService = createProjectService();

export const getProject = (input) => projectService.getProject(input);
export const updateProjectDetails = (input) => projectService.updateProjectDetails(input);
