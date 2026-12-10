# Project overview API

## Endpoints

- `GET /api/v1/projects/:projectId`
- `GET /api/v1/projects/:projectId/tasks`

Legacy `/api/projects/:projectId` and `/api/projects/:projectId/tasks` aliases remain available.
Both endpoints require `Authorization: Bearer <access-token>` and a valid project UUID.

The server derives access from the authenticated user's current membership in the project's
organization. Client-supplied organization IDs are not used to authorize reads. A missing project
and a project outside the caller's organizations both return the same `404 PROJECT_NOT_FOUND`
response.

## Responses

Project details return the standard success envelope with `data.project`:

```json
{
  "success": true,
  "message": "Project fetched successfully",
  "data": {
    "project": {
      "id": "11111111-1111-4111-8111-111111111111",
      "name": "Product launch",
      "description": "Prepare the product launch",
      "status": "ACTIVE",
      "organization": {
        "id": "22222222-2222-4222-8222-222222222222",
        "name": "Engineering"
      }
    }
  }
}
```

Task reads return paginated `data.items` and `data.pagination` (`page` and `limit` query
parameters are supported). Items include persisted task status, priority, due date, and assignee
name; soft-deleted tasks are excluded. The current overview API does not expose milestones, so
the client reports milestone tracking as unavailable rather than inventing entries.

```json
{
  "success": true,
  "message": "Project tasks fetched successfully",
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 100,
      "total": 0,
      "totalPages": 0,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

## Errors

- `400`: invalid project UUID.
- `401`: missing or invalid access token.
- `404`: project does not exist or the caller is not a member of its organization.
- `500`: unexpected database or server failure.


## Update project details

`PATCH /api/v1/organizations/:organizationId/projects/:projectId`

Requires a valid Bearer access token and current organization membership. The caller must be an
organization `OWNER` or `ADMIN`, or have a persisted `ProjectMember` record with role `MANAGER`
for this exact project. The project and current membership are resolved from the database inside
a serializable transaction; token organization and role claims are not trusted.

The request body must contain at least one field. Unknown and immutable fields are rejected.

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | Trimmed, 1–120 characters |
| `description` | string or null | Trimmed, maximum 2,000 characters; null clears it |
| `status` | enum | `ACTIVE`, `ARCHIVED`, `ON_HOLD`, or `COMPLETED` |

Example:

```http
PATCH /api/v1/organizations/11111111-1111-4111-8111-111111111111/projects/22222222-2222-4222-8222-222222222222
Authorization: Bearer <access-token>
Content-Type: application/json

{
  "name": "Platform launch",
  "description": "Updated delivery plan",
  "status": "ON_HOLD"
}
```

Successful updates return the standard `{ success, message, data }` envelope. A caller outside
the project's organization receives `404 PROJECT_NOT_FOUND`; a current organization member
without update permission receives `403 FORBIDDEN`. Concurrent serializable conflicts return
`409 PROJECT_UPDATE_CONFLICT`.
