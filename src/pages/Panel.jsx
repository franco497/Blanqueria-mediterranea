import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { Footer } from "../components/Footer";

const opciones = [
  {
    to: "/mercaderia",
    titulo: "Mercadería",
    detalle: "Cargá, modificá y borrá productos.",
  },
  {
    to: "/pedidos-recibidos",
    titulo: "Pedidos recibidos",
    detalle: "Visualiza los pedidos y marcá su estado.",
  },
  {
    to: "/equipo",
    titulo: "Equipo",
    detalle: "Visualiza, cargá y gestioná a los equipos.",
  },
  {
    to: "/stock",
    titulo: "Stock",
    detalle: "Visualizá y ajustá el stock de los productos.",
  },
];

export function Panel() {
  const { profile, signOut } = useAuth();

  return (
    <div className="app-layout">
      <header className="app-header">
        <div>
          <p className="brand-small">Blanquería</p>
          <h2 className="brand-title">Mediterránea</h2>
        </div>
        <button className="btn-outline" onClick={signOut}>
          Salir
        </button>
      </header>
      <main className="page-content">
        <h1 className="page-title">Hola, {profile?.nombre || "Clarisa"}</h1>
        <div className="card-grid">
          {opciones.map((o) => (
            <Link key={o.to} to={o.to} className="card-link">
              <div className="card">
                <h2 className="card-title">{o.titulo}</h2>
                <p className="card-detail">{o.detalle}</p>
                <p className="card-cta">Entrar →</p>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
