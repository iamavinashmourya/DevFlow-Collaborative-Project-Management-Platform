import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import SavedViewsPanel from '../features/savedViews/SavedViewsPanel.jsx';
import FilterControls from '../features/savedViews/FilterControls.jsx';
import { useUrlFilters } from '../features/savedViews/useUrlFilters.js';
import { createSavedViewsApi } from '../features/savedViews/savedViewsApi.js';

// Optional while auth/shared-client PR #103 is unmerged. Remove this bridge
// when integrating with the real authenticated task/project pages.
const shared = import.meta.glob('../shared/api/client.js', { eager: true });
const sessions = import.meta.glob('../features/auth/session.js', { eager: true });
const request = shared['../shared/api/client.js']?.apiRequest;
const session = sessions['../features/auth/session.js'];

function Workspace({ scope, organizationId, token, onSessionExpired }) {
  const { filters, valid, invalid, applyFilters } = useUrlFilters(scope);
  const location = useLocation();
  const api = useMemo(() => request && token && organizationId
    ? createSavedViewsApi(request, { organizationId, scope, token }) : null, [organizationId, scope, token]);
  return <>
    <FilterControls key={location.search} scope={scope} filters={filters} invalid={invalid} onApply={applyFilters} />
    <SavedViewsPanel scope={scope} filters={valid ? filters : null} onApply={applyFilters} api={api} onSessionExpired={onSessionExpired} />
  </>;
}

export default function SavedViewsPage() {
  const { organizationId, scope: routeScope } = useParams();
  const scope = routeScope === 'tasks' ? 'TASK' : routeScope === 'projects' ? 'PROJECT' : null;
  const [expired, setExpired] = useState(false);
  const token = expired ? null : session?.getSessionToken?.();
  function onSessionExpired() { session?.clearSession?.(); setExpired(true); }
  return <main className="shell">
    <nav className="nav"><Link className="brand" to="/">◈ DevFlow</Link><span className="nav-note">Saved views</span></nav>
    <h1>Saved views</h1>
    {!scope ? <p role="alert">Choose tasks or projects.</p> : <>
      <p>This integration page manages filter preferences; task and project results will be connected in their respective pages.</p>
      <nav aria-label="Saved view type" className="actions">
        <Link className="secondary" to={'/organizations/' + encodeURIComponent(organizationId) + '/saved-views/tasks'}>Task views</Link>
        <Link className="secondary" to={'/organizations/' + encodeURIComponent(organizationId) + '/saved-views/projects'}>Project views</Link>
      </nav>
      {!request && <p role="status">Shared API client is not installed on this branch yet.</p>}
      {request && !token && <p role="status"><Link to="/login">Sign in</Link> to manage saved views.</p>}
      <Workspace key={JSON.stringify([organizationId, scope, token])} scope={scope} organizationId={organizationId} token={token} onSessionExpired={onSessionExpired} />
    </>}
  </main>;
}
