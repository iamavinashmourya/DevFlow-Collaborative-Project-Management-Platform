import test from 'node:test';
import assert from 'node:assert/strict';
import { createPasswordChangeService } from '../src/services/password-change.service.js';

const user = { id: 'user-1', passwordHash: 'old-hash', isActive: true };

function harness({ compare = async (plain) => plain === 'current-password', updateCount = 1 } = {}) {
  const updates = [];
  const db = {
    user: {
      findUnique: async () => user,
      updateMany: async (query) => { updates.push(query); return { count: updateCount }; },
    },
  };
  const service = createPasswordChangeService({
    db,
    compare,
    hash: async (value, rounds) => `hash:${rounds}:${value}`,
  });
  return { service, updates };
}

test('changes password only after verifying current password and stores a hash', async () => {
  const { service, updates } = harness();
  assert.deepEqual(await service({ userId: user.id, currentPassword: 'current-password', newPassword: 'a-new-password-123' }), { passwordChanged: true });
  assert.equal(updates.length, 1);
  assert.equal(updates[0].where.passwordHash, 'old-hash');
  assert.equal(updates[0].data.passwordHash, 'hash:12:a-new-password-123');
});

test('rejects an incorrect current password without writing', async () => {
  const { service, updates } = harness({ compare: async () => false });
  await assert.rejects(
    service({ userId: user.id, currentPassword: 'wrong-password', newPassword: 'a-new-password-123' }),
    (error) => error.statusCode === 400 && error.code === 'CURRENT_PASSWORD_INVALID',
  );
  assert.equal(updates.length, 0);
});

test('rejects reuse of the current password', async () => {
  const { service, updates } = harness({ compare: async (plain) => plain === 'current-password' });
  await assert.rejects(
    service({ userId: user.id, currentPassword: 'current-password', newPassword: 'current-password' }),
    (error) => error.statusCode === 400 && error.code === 'PASSWORD_REUSE',
  );
  assert.equal(updates.length, 0);
});

test('uses a conditional update to prevent concurrent password overwrite', async () => {
  const { service } = harness({ updateCount: 0 });
  await assert.rejects(
    service({ userId: user.id, currentPassword: 'current-password', newPassword: 'a-new-password-123' }),
    (error) => error.statusCode === 409 && error.code === 'PASSWORD_CONFLICT',
  );
});
