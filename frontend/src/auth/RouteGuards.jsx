import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";

function RouteLoading() {
  return (
    <main className="route-loading" role="status">
      <span className="loading-spinner" aria-hidden="true" />
      Loading your workspace...
    </main>
  );
}

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <RouteLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

export function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <RouteLoading />;
  if (user) return <Navigate to="/" replace />;
  return children;
}
