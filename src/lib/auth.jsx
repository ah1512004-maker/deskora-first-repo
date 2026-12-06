// Simulated login state and route guards. This only hides pages in the browser:
// it is NOT real security. A real backend must check permissions on every request.

import { createContext, useContext } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getMe, logout } from '../data/api.js';
import { ROLE_GROUPS, roleGroup, dashboardPath } from '../data/roles.js';
import { useQuery } from './hooks.js';
import { Loading } from '../components/ui.jsx';

const AuthContext = createContext({ me: null, loading: true });

export function AuthProvider({ children }) {
  const { data, loading } = useQuery(getMe);
  return <AuthContext.Provider value={{ me: data ?? null, loading }}>{children}</AuthContext.Provider>;
}

/** { me: { user, company } | null, loading }. company is null for super admins. */
export function useAuth() {
  return useContext(AuthContext);
}

/** The logged-in user's role group: 'super-admin' | 'company-admin' | 'agent' | 'customer'. */
export function useRoleGroup() {
  const { me } = useAuth();
  return me ? roleGroup(me.user.role) : null;
}

// True while the user is logging out, so the guard sends them home instead of to /login.
let loggingOut = false;

/** Returns a function that logs out and goes to the home page. Use it for every Log out button inside the app. */
export function useLogout() {
  const navigate = useNavigate();
  return async () => {
    loggingOut = true;
    await logout();
    navigate('/login', { replace: true });
  };
}

export function RequireAuth({ children }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!me) return loggingOut ? <Navigate to="/login" replace /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
  loggingOut = false;
  return children;
}

/** Only these exact roles (for example ['owner', 'admin']). Others go to their own dashboard. */
export function RequireRole({ roles, children }) {
  const { me } = useAuth();
  if (!roles.includes(me?.user.role)) return <Navigate to={me ? dashboardPath(me.user.role) : '/login'} replace />;
  return children;
}

/** Only these role groups (for example ['company-admin', 'agent']). Others go to their own dashboard. */
export function RequireGroup({ groups, children }) {
  const roles = groups.flatMap((g) => ROLE_GROUPS[g].roles);
  return <RequireRole roles={roles}>{children}</RequireRole>;
}

/** Sends a logged-in user to their own dashboard. */
export function DashboardRedirect() {
  const { me } = useAuth();
  return <Navigate to={me ? dashboardPath(me.user.role) : '/login'} replace />;
}
