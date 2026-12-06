import { createContext, useContext } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getMe } from '../data/api.js';
import { useQuery } from './hooks.js';
import { Loading } from '../components/ui.jsx';

const AuthContext = createContext({ me: null, loading: true });

export function AuthProvider({ children }) {
  const { data, loading } = useQuery(getMe);
  return <AuthContext.Provider value={{ me: data ?? null, loading }}>{children}</AuthContext.Provider>;
}

/** { me: { user, company } | null, loading } */
export function useAuth() {
  return useContext(AuthContext);
}

export function RequireAuth({ children }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export function RequireRole({ roles, children }) {
  const { me } = useAuth();
  if (!roles.includes(me?.user.role)) return <Navigate to="/app" replace />;
  return children;
}
