import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";

export function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await signIn(email.trim(), password);
      // Consultar el perfil directamente para saber el rol
      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", data.user.id)
        .single();

      if (profile?.rol === "admin") {
        navigate("/panel", { replace: true });
      } else {
        navigate("/pedidos", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Email o contraseña incorrectos.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="login-layout">
      <div className="login-hero">
        {/* Acá va tu imagen hero-blanqueria.jpg */}
      </div>
      <div className="login-form-wrapper">
        <div className="login-form-container">
          <p className="login-brand-small">Blanquería</p>
          <h1 className="login-brand-title">Mediterránea</h1>
          <p className="login-subtitle">
            Ingresá con tu email para administrar la mercadería o hacer pedidos.
          </p>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                required
                autoComplete="email"
              />
            </div>
            <div className="form-field">
              <label htmlFor="password">Contraseña</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
            </div>
            {error && <p className="form-error">{error}</p>}
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Ingresando…" : "Ingresar"}
            </button>
          </form>

          <p className="login-note">
            ¿Olvidaste tu contraseña? Pedile a la administradora que te la resetee.
          </p>
        </div>
      </div>
    </div>
  );
}