import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout, RegisterForm } from '../features/auth/index.js';
import { getSafeRedirect } from '../features/auth/redirect.js';
import { setAccessToken } from '../lib/api.js';
import { useDocumentTitle } from '../shared/hooks/useDocumentTitle.js';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [params] = useSearchParams();
  const signInTo = `/login${search}`; // keep ?next= (e.g. an invitation) when switching forms

  useDocumentTitle('Create account · DevFlow');

  function handleRegistered({ accessToken, email }) {
    if (accessToken) {
      // The server signs new users in, like the onboarding flow expects.
      setAccessToken(accessToken);
      navigate(getSafeRedirect(params), { replace: true });
    } else {
      navigate(signInTo, { state: { registered: true, email } });
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start organizing projects with your team."
      footer={
        <>
          Already have an account? <Link to={signInTo}>Sign in</Link>
        </>
      }
    >
      <RegisterForm signInTo={signInTo} onSuccess={handleRegistered} />
    </AuthLayout>
  );
}
