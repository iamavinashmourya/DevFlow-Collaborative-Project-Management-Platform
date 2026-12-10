# Saved views UI — issue #179 (draft integration)

Reusable React components live in `client/src/features/savedViews`. The filter codec validates saved filters atomically; the URL is the canonical filter state. Applying a view replaces the active scope's filter keys, keeps unrelated query parameters, resets pagination, and supports browser history. The saved views list comes from the API, never localStorage.

## Integration status

The fork main at implementation time contains only the landing page and health API. Upstream issue [#148](https://github.com/rajan9test/DevFlow-Collaborative-Project-Management-Platform/issues/148) has no merged saved-view API or published contract. PRs #103 (shared API client/session), #116 (shell), #117 (projects), #93 (board), #189 (organization switcher) and #121 (feedback) were open. The integration route `/organizations/:organizationId/saved-views/tasks` (or `projects`) uses the existing shell and shows the filter controls; CRUD is unavailable until authenticated shared API support is present. It does not display task/project results because those pages are not yet integrated. Do not interpret this draft as a completed end-to-end implementation.

The optional shared client/session bridge in SavedViewsPage is temporary; replace it with the real host page's authentication and organization context after the related PRs merge. No token is parsed or stored by the saved-view feature; backend permissions are authoritative.

## Proposed contract — not yet approved

- GET /api/v1/organizations/:organizationId/saved-views?type=TASK|PROJECT — shared client unwraps data containing { views: [...] }
- POST same collection — { name, visibility, type, filters }
- PATCH collection/:id — { name } or { filters }
- DELETE collection/:id — shared success envelope expected (confirm 204 handling with shared client)
- View fields: id, name, type, visibility (PRIVATE or SHARED), filters; optional backend permission flags permissions.canUpdate and permissions.canDelete. Explicit false disables the corresponding action; missing metadata is not treated as authorization. The server must enforce every operation.
- TASK provisional fields: status (TODO, IN_PROGRESS, REVIEW, DONE), priority (LOW, MEDIUM, HIGH), assigneeId and projectId (UUID).
- PROJECT provisional fields: status (ACTIVE, COMPLETED, ARCHIVED), search (nonblank, max 100 chars).
- Confirm fields, values, URL path, response envelopes, organization scope, visibility, name limits and capabilities with #148. Unknown or invalid saved filters leave existing active filters intact. Deleted resource references must be checked by the real task/project data API.

## Host page integration

Use useUrlFilters(scope) in the actual page; pass its filters and applyFilters to SavedViewsPanel and use the same validated filters to query results from the existing paginated task/project API. Do not filter only the visible page of paginated data. Key the panel by authenticated session, organization and scope, and memoize the injected API adapter. On 401 invoke the host session-expiry behavior; on 403 keep existing views. Mutation success triggers a fresh list; if that refresh fails, the UI shows a retry instead of fabricated data.

## Verification

```sh
npm install
npm test -w client
npm run build -w client
```

Vitest and Testing Library versions align with PR #103; coordinate package changes and the single shared configuration rather than adding another test setup. Tests use a test-only in-memory API fixture, not live persistence. Verify real CRUD, authorization, refresh, cross-organization isolation, desktop/mobile and keyboard interactions after dependency integration. Review and reconcile the small App.jsx route addition with #116/#117/#93 and reuse shared feedback from #121 when available. No server, migration, global stylesheet or existing landing content changed.
