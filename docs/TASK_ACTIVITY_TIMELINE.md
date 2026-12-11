# Task Activity Timeline Panel

The `TaskActivityTimeline` component (`client/src/features/activity/TaskActivityTimeline.jsx`) displays task history events in chronological order with pagination, accessible localized timestamps, and safe actor/metadata rendering.

## Features
- **Shared versioned API client**: Uses `client/src/lib/api.js` (`VITE_API_URL` or `/api/v1` by default; never hardcodes `localhost`), calling `GET /api/v1/projects/:projectId/activities` and filtering events to `taskId` on the client.
- **Chronological ordering & pagination**: Supports incremental loading via **Load more** using DevFlow's `items` + `pagination` (`page`, `limit`, `total`, `totalPages`, `hasNextPage`, `hasPrevPage`) contract.
- **Safe rendering**:
  - Deleted (`isDeleted: true`) or deactivated (`isActive: false` / `deactivatedAt`) actors render as `Former user` or `Deactivated user`.
  - Only safe, human-readable summaries are rendered for `TASK_CREATED`, `TASK_UPDATED`, `TASK_ASSIGNED`, `TASK_UNASSIGNED`, `COMMENT_ADDED`, and `STATUS_CHANGED`—internal IDs and raw metadata are never exposed.
- **Accessible & responsive states**: Includes loading (`role="status"`), empty, error (`role="alert"` with **Retry**), localized `<time>` elements with `aria-label`, visible focus rings, and mobile-friendly layout.

## Route & Usage
- Route: `/projects/:projectId/tasks/:taskId/activity` (preview with sample data: `?demo=1`)
- Component usage:

```jsx
import TaskActivityTimeline from './features/activity/TaskActivityTimeline.jsx';

<TaskActivityTimeline projectId={projectId} taskId={taskId} initialLimit={20} />
```

## Expected API Contract

`GET /api/v1/projects/:projectId/activities?page=1&limit=20`

```json
{
  "success": true,
  "message": "Activity fetched",
  "data": {
    "items": [
      {
        "id": "evt-1",
        "taskId": "task-1",
        "action": "STATUS_CHANGED",
        "createdAt": "2026-12-10T10:00:00.000Z",
        "actor": { "name": "Grace Hopper", "isActive": true },
        "metadata": { "fromStatus": "TODO", "toStatus": "IN_PROGRESS" }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

## Testing & Build
- Run client tests: `npm run test -w client`
- Build client bundle: `npm run build -w client`
