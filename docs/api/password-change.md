# Shared API authentication contract

All protected Express routes must use the single middleware exported from
`server/src/middleware/require-auth.js`:

```js
import { requireAuth } from '../middleware/require-auth.js';
router.get('/protected-resource', requireAuth, controller);
```

## Token contract

- Header: `Authorization: Bearer <JWT>`
- Signing algorithm: HS256 only.
- `sub`: required canonical user ID; whitespace-only subjects are rejected.
- `exp`: required expiration claim.
- `orgId`: optional active-organization context only. It is not proof of
  authorization; every controller/service must re-check the user's membership
  and role in the database for the requested organization/resource.
- Signing secret: `JWT_SECRET`, validated centrally and required to contain
  at least 32 characters by the middleware.

## Request identity

After authentication, `req.user` has one shape:

```js
{
  id: string,
  name: string,
  email: string,
  organizationId?: string
}
```

The middleware reloads the user from the database on every request. Missing
users and users with `isActive === false` receive 401, so deactivation
invalidates existing tokens immediately. The `isActive` check is
forward-compatible with the account-deactivation schema migration in PR #88.

## Integration requirements

Feature PRs must not add their own JWT parsing, signature verification, user
lookup, or account-active checks. They must use this middleware and keep
resource-specific tenant membership and role checks in their services.


## Change password

`PATCH /api/v1/auth/password` requires the shared `requireAuth` middleware. The user ID is taken from the authenticated request, never from client input. The current password is verified, password reuse is rejected, and the new bcrypt hash is stored with a conditional update to prevent concurrent password changes from silently overwriting one another.

The new password must contain at least 12 characters and no more than 72 UTF-8 bytes (bcrypt's input limit). The request accepts only `currentPassword` and `newPassword`. Password hashes are never returned. Existing access tokens remain valid until expiry; token revocation is handled by the session/logout strategy.
