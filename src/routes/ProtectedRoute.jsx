import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function ProtectedRoute({ rol, children }) {
  const { session, profile, loading } = useAuth();
  if (loading) return <p>Cargando…</p>;
  if (!session) return <Navigate to="/" replace />;
  if (rol && profile?.rol !== rol) {
    return <Navigate to={profile?.rol === "admin" ? "/panel" : "/pedidos"} replace />;
  }
  return children;
}