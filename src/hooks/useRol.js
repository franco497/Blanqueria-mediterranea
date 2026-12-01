import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth";

export function useRol(rolRequerido) {
  const { profile, loading, session } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!session) {
      navigate("/", { replace: true });
      return;
    }
    if (profile?.rol !== rolRequerido) {
      navigate(profile?.rol === "admin" ? "/panel" : "/pedidos", { replace: true });
    }
  }, [profile, loading, session, rolRequerido, navigate]);

  return profile?.rol;
}