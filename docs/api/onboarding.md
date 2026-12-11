# First-run onboarding API

All endpoints are versioned under `/api/v1` and require a valid bearer token.

## Read progress

`GET /onboarding`

Returns `dismissed`, `completed`, `visible`, and the three server-derived steps: organization, project, and teammates. Completion is based on current memberships, project counts, and organization membership counts—not browser state.

## Dismiss or resume

`PATCH /onboarding`

Request body:

```json
{ "dismissed": true }
```

The dismissal timestamp is stored on the authenticated user. Send `false` to resume.

## Workspace actions

- `GET /organizations` — list organizations the user belongs to.
- `POST /organizations` — create an organization and OWNER membership atomically.
- `POST /organizations/:organizationId/invitations` — create an invitation link (OWNER/ADMIN only).
- `POST /invitations/accept` — accept a single-use invitation using its token.
- `POST /projects` — create a project in an organization where the user is a member.

Invitation tokens are stored as SHA-256 digests, expire after seven days, and are only accepted by an account whose email matches the invitation.
