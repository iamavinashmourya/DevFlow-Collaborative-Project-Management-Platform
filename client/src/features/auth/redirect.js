export const DEFAULT_AFTER_AUTH_PATH = '/onboarding';

/**
 * Where to go after signing in or registering: the `?next=` path (used by the
 * invitation flow) when it is a same-site path, otherwise onboarding.
 * Absolute, protocol-relative and backslash URLs are ignored (no open redirects).
 */
export function getSafeRedirect(searchParams) {
  const next = searchParams?.get('next');
  return next?.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : DEFAULT_AFTER_AUTH_PATH;
}
