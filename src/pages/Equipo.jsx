import { useEffect, useState } from "react";
import { useRol } from "../hooks/useRol";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { BackButton } from "../components/BackButton";
import { Footer } from "../components/Footer";
import { ModalDetallesVendedora } from "../components/ModalDetallesVendedora";
import { ModalEditarVendedora } from "../components/ModalEditarVendedora";

export function Equipo() {
  const rol = useRol("admin");
  const { profile, signOut } = useAuth();
  const [vendedoras, setVendedoras] = useState([]);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mensaje, setMensaje] = useState(null);
  const [creando, setCreando] = useState(false);
  const [vendedoraDetalles, setVendedoraDetalles] = useState(null);
  const [vendedoraEditar, setVendedoraEditar] = useState(null);

  async function cargarVendedoras() {
    const { data } = await supabase
      .from("profiles")
      .select("id, nombre, rol, email, created_at")
      .eq("rol", "ventas")
      .order("nombre");
    setVendedoras(data ?? []);
  }

  useEffect(() => {
    if (rol === "admin") cargarVendedoras();
  }, [rol]);

  async function crearVendedora(e) {
    e.preventDefault();
    setCreando(true);
    setMensaje(null);
    try {
      const { data, error } = await supabase.functions.invoke(
        "crear-vendedora",
        {
          body: { nombre: nombre.trim(), email: email.trim(), password },
        },
      );
      if (error) throw error;
      setMensaje({ tipo: "ok", texto: "Vendedor/a creado correctamente." });
      setNombre("");
      setEmail("");
      setPassword("");
      await cargarVendedoras();
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setCreando(false);
    }
  }

  if (rol !== "admin") return null;

  return (
    <div className="app-layout">
      <header className="app-header">
        <div>
          <p className="brand-small">Blanquería</p>
          <h2 className="brand-title">Mediterránea</h2>
        </div>
        <div className="header-actions">
          <button className="btn-outline btn-sm" onClick={signOut}>
            Salir
          </button>
        </div>
      </header>
      <main className="page-content">
        <BackButton label="Volver" to="/panel" />
        <h1 className="page-title">Equipo</h1>
        <p className="page-subtitle">
          Cargá a tus vendedoras para que puedan hacer pedidos.
        </p>

        <div className="equipo-grid">
          <section className="card">
            <h2 className="card-title">Nuevo vendedor/a</h2>
            <br />
            <form className="stack" onSubmit={crearVendedora}>
              <div className="form-field">
                <label>Nombre</label>
                <input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="María López"
                  autoComplete="name"
                  required
                />
              </div>
              <div className="form-field">
                <label>Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maria@blanqueria.com"
                  autoComplete="username"
                  required
                />
              </div>
              <div className="form-field">
                <label>Contraseña</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  autoComplete="new-password"
                  required
                />
              </div>
              {mensaje && (
                <p className={`form-msg form-msg-${mensaje.tipo}`}>
                  {mensaje.texto}
                </p>
              )}
              <button type="submit" className="btn-primary" disabled={creando}>
                {creando ? "Creando…" : "Crear vendedor/a"}
              </button>
            </form>
          </section>

          <section>
            <h2 className="section-title">Vendedor/a activo</h2>
            <ul className="equipo-lista">
              {vendedoras.map((v) => (
                <li key={v.id} className="card equipo-card">
                  <span className="equipo-nombre">{v.nombre}</span>
                  <div className="equipo-card-actions">
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => setVendedoraDetalles(v)}
                    >
                      Ver detalles
                    </button>
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => setVendedoraEditar(v)}
                    >
                      Editar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
      <Footer />

      {vendedoraDetalles ? (
        <ModalDetallesVendedora
          vendedora={vendedoraDetalles}
          onClose={() => setVendedoraDetalles(null)}
        />
      ) : null}

      {vendedoraEditar ? (
        <ModalEditarVendedora
          vendedora={vendedoraEditar}
          onClose={() => setVendedoraEditar(null)}
          onGuardado={() => cargarVendedoras()}
        />
      ) : null}
    </div>
  );
}