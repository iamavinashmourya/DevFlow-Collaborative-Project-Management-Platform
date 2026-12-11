import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import express from 'express';
import { requestIdMiddleware } from '../src/middleware/request-id.js';
import { createTaskRouter } from '../src/routes/task.routes.js';

let server;
let baseUrl;

before(async () => {
  const app = express();
  app.use(requestIdMiddleware);
  app.use(
    '/api/v1/tasks',
    createTaskRouter(
      { deleteTask: async () => ({ deleted: true }) },
      {
        auth: (req, _res, next) => {
          req.user = { id: '55555555-5555-4555-8555-555555555555' };
          next();
        },
      },
    ),
  );

  server = http.createServer(app);
  server.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!server) return;
  server.closeAllConnections();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('DELETE /api/v1/tasks/:taskId returns standard error envelope with requestId for invalid x-organization-id header', async () => {
  const response = await fetch(
    `${baseUrl}/api/v1/tasks/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa`,
    {
      method: 'DELETE',
      headers: {
        'x-request-id': 'req-task-hdr-1',
        'x-organization-id': 'not-a-uuid',
      },
    },
  );
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.deepEqual(body, {
    success: false,
    message: 'Validation failed',
    requestId: 'req-task-hdr-1',
    errors: [
      {
        field: 'headers.x-organization-id',
        message: 'Must be a valid organization UUID',
      },
    ],
  });
});
