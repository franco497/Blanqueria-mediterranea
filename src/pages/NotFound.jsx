import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <div className="page-content">
      <h1>404 — Página no encontrada</h1>
      <Link to="/">Volver al inicio</Link>
    </div>
  );
}