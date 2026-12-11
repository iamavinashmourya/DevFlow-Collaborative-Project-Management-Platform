import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button } from '../shared/ui/index.js';
import { AuthLayout, LoginForm } from '../features/auth/index.js';
import { getSafeRedirect } from '../features/auth/redirect.js';
import { clearAccessToken } from '../lib/api.js';
import { getSessionStatus } from '../lib/session.js';
import { useDocumentTitle } from '../shared/hooks/useDocumentTitle.js';

export default function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = getSafeRedirect(params);
  const registered = Boolean(location.state?.registered);
  const prefillEmail = location.state?.email || '';
  // Protected screens can redirect here with `state.sessionExpired` when the API rejects the
  // stored token (lib/api.js sets `error.sessionExpired`). An expired stored token is detected on load too.
  const [initialStatus] = useState(() => getSessionStatus());
  const sessionExpired = Boolean(location.state?.sessionExpired) || initialStatus === 'expired';
  const [alreadySignedIn, setAlreadySignedIn] = useState(initialStatus === 'active' && !location.state?.sessionExpired);

  useDocumentTitle('Sign in · DevFlow');

  // Drop the stale token so it is never sent again.
  useEffect(() => {
    if (sessionExpired) clearAccessToken();
  }, [sessionExpired]);

  function handleSignOut() {
    clearAccessToken();
    setAlreadySignedIn(false);
  }

  if (alreadySignedIn) {
    return (
      <AuthLayout title="You're already signed in">
        <div className="auth-success">
          <Alert variant="success" title="Your session is active">
            Continue where you left off, or sign out to use a different account.
          </Alert>
          <Link className="ui-button ui-button--primary ui-button--block" to={destination}>
            Continue to DevFlow
          </Link>
          <Button className="ui-button--secondary ui-button--block" onClick={handleSignOut}>
            Sign out
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Sign in to DevFlow"
      subtitle="Welcome back. Enter your details to continue."
      footer={
        <>
          New to DevFlow? <Link to={`/register${location.search}`}>Create an account</Link>
        </>
      }
    >
      {sessionExpired && !registered && (
        <Alert variant="info" title="Session expired">
          Your session has expired. Please sign in again.
        </Alert>
      )}
      {registered && (
        <Alert variant="success" title="Account created">
          Sign in with your new password to get started.
        </Alert>
      )}
      <LoginForm
        defaultEmail={prefillEmail}
        autoFocusPassword={registered}
        onSuccess={() => navigate(destination, { replace: true })}
      />
    </AuthLayout>
  );
}
