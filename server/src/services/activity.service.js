import { prisma as defaultPrisma } from '../config/database.js';
import { createHttpError } from '../utils/http-error.js';
import { projectAccessWhere } from './project.service.js';

const SAFE_METADATA_KEYS = new Set(['fromStatus', 'toStatus', 'fields', 'assignee']);

function sanitizeMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return undefined;
  const safe = {};
  for (const key of Object.keys(metadata)) {
    if (!SAFE_METADATA_KEYS.has(key)) continue;
    if (key === 'assignee' && metadata.assignee && typeof metadata.assignee === 'object') {
      safe.assignee = {
        name: metadata.assignee.name,
        isActive: metadata.assignee.isActive !== false,
      };
    } else {
      safe[key] = metadata[key];
    }
  }
  return Object.keys(safe).length > 0 ? safe : undefined;
}

export async function listProjectActivities(
  { projectId, userId, taskId, skip = 0, take = 20 },
  db = defaultPrisma,
) {
  if (typeof userId !== 'string' || userId.trim().length === 0) {
    throw createHttpError(401, 'UNAUTHENTICATED', 'Authentication required');
  }

  const project = await db.project.findFirst({
    where: projectAccessWhere(projectId, userId),
    select: { id: true, organizationId: true },
  });
  if (!project) {
    throw createHttpError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  const taskRows = await db.task.findMany({
    where: {
      projectId: project.id,
      ...(taskId ? { id: taskId } : {}),
    },
    select: { id: true },
  });
  const taskIds = taskRows.map((row) => row.id);
  if (taskIds.length === 0) {
    return { items: [], total: 0 };
  }

  const where = {
    organizationId: project.organizationId,
    entityType: 'TASK',
    entityId: { in: taskIds },
  };

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      skip,
      take,
      select: {
        id: true,
        action: true,
        entityId: true,
        createdAt: true,
        metadata: true,
        actor: {
          select: {
            name: true,
            isActive: true,
            deactivatedAt: true,
          },
        },
      },
    }),
    db.auditLog.count({ where }),
  ]);

  const items = logs.map((entry) => ({
    id: entry.id,
    taskId: entry.entityId,
    action: entry.action,
    createdAt: entry.createdAt instanceof Date ? entry.createdAt.toISOString() : entry.createdAt,
    actor: entry.actor
      ? {
          name: entry.actor.name,
          isActive: entry.actor.isActive,
          deactivatedAt: entry.actor.deactivatedAt,
        }
      : { isDeleted: true },
    ...(sanitizeMetadata(entry.metadata) ? { metadata: sanitizeMetadata(entry.metadata) } : {}),
  }));

  return { items, total };
}
