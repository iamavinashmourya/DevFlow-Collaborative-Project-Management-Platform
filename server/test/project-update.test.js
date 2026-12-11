import test from 'node:test';
import assert from 'node:assert/strict';
import { createProjectService } from '../src/services/project.service.js';

const projectId = '11111111-1111-4111-8111-111111111111';
const organizationId = '22222222-2222-4222-8222-222222222222';
const userId = '33333333-3333-4333-8333-333333333333';

function makePrisma({ organizationRole = 'OWNER', projectRole = null, visible = true, transactionError = null } = {}) {
  const state = {
    project: {
      id: projectId, organizationId, name: 'Old name', description: 'Old description',
      status: 'ACTIVE', createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-02T00:00:00Z'),
    },
    calls: { query: null, update: null, isolation: null },
  };
  const tx = {
    project: {
      findFirst: async (args) => {
        state.calls.query = args;
        if (!visible) return null;
        return {
          ...state.project,
          organization: { memberships: organizationRole ? [{ role: organizationRole }] : [] },
          members: projectRole ? [{ role: projectRole }] : [],
        };
      },
      update: async (args) => {
        state.calls.update = args;
        Object.assign(state.project, args.data);
        return { ...state.project };
      },
    },
  };
  const prisma = {
    state,
    $transaction: async (callback, options) => {
      state.calls.isolation = options?.isolationLevel;
      if (transactionError) throw transactionError;
      return callback(tx);
    },
  };
  return prisma;
}

test('OWNER can update project details and only supplied fields change', async () => {
  const prisma = makePrisma();
  const service = createProjectService(prisma);
  const result = await service.updateProjectDetails({
    projectId, organizationId, userId,
    updates: { name: 'New name', description: null },
  });

  assert.equal(result.name, 'New name');
  assert.equal(result.description, null);
  assert.equal(result.status, 'ACTIVE');
  assert.equal(prisma.state.calls.isolation, 'Serializable');
  assert.deepEqual(prisma.state.calls.query.where.organization, { memberships: { some: { userId } } });
});

test('project MANAGER can update when they are also an organization member', async () => {
  const prisma = makePrisma({ organizationRole: 'MEMBER', projectRole: 'MANAGER' });
  const result = await createProjectService(prisma).updateProjectDetails({
    projectId, organizationId, userId, updates: { status: 'COMPLETED' },
  });
  assert.equal(result.status, 'COMPLETED');
});

test('ordinary organization member cannot update project', async () => {
  const prisma = makePrisma({ organizationRole: 'MEMBER' });
  await assert.rejects(
    createProjectService(prisma).updateProjectDetails({
      projectId, organizationId, userId, updates: { name: 'Unauthorized' },
    }),
    (error) => error.statusCode === 403 && error.code === 'FORBIDDEN',
  );
  assert.equal(prisma.state.calls.update, null);
});

test('cross-organization and missing projects are concealed as 404', async () => {
  const prisma = makePrisma({ visible: false });
  await assert.rejects(
    createProjectService(prisma).updateProjectDetails({
      projectId, organizationId, userId, updates: { name: 'Cross tenant' },
    }),
    (error) => error.statusCode === 404 && error.code === 'PROJECT_NOT_FOUND',
  );
  assert.equal(prisma.state.calls.update, null);
});

test('missing actor is rejected before database access', async () => {
  const prisma = makePrisma();
  await assert.rejects(
    createProjectService(prisma).updateProjectDetails({
      projectId, organizationId, userId: null, updates: { name: 'No actor' },
    }),
    (error) => error.statusCode === 401 && error.code === 'UNAUTHENTICATED',
  );
});

test('serializable transaction conflicts return a retryable 409', async () => {
  const prisma = makePrisma({
    transactionError: Object.assign(new Error('serialization failure'), { code: 'P2034' }),
  });
  await assert.rejects(
    createProjectService(prisma).updateProjectDetails({
      projectId, organizationId, userId, updates: { name: 'Retry me' },
    }),
    (error) => error.statusCode === 409 && error.code === 'PROJECT_UPDATE_CONFLICT',
  );
});
