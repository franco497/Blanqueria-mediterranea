import { useEffect, useState, useMemo } from "react";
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
  const [filtroEstado, setFiltroEstado] = useState("activos");

  async function cargarVendedoras() {
    const { data } = await supabase
      .from("profiles")
      .select("id, nombre, rol, email, created_at, activo")
      .eq("rol", "ventas")
      .order("nombre");
    setVendedoras(data ?? []);
  }

  useEffect(() => {
    if (rol === "admin") cargarVendedoras();
  }, [rol]);

  // Filtrar por estado
  const vendedorasFiltradas = useMemo(() => {
    if (filtroEstado === "activos") {
      return vendedoras.filter((v) => v.activo !== false);
    }
    if (filtroEstado === "inactivos") {
      return vendedoras.filter((v) => v.activo === false);
    }
    return vendedoras;
  }, [vendedoras, filtroEstado]);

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

  async function borrarVendedora(v) {
    if (!confirm(`¿Borrar a "${v.nombre}"? Podrá restaurarse después.`)) return;
    try {
      const { data, error } = await supabase.functions.invoke(
        "borrar-vendedora",
        { body: { id: v.id } }
      );
      if (error) throw error;
      setMensaje({ tipo: "ok", texto: "Vendedor/a borrado correctamente." });
      await cargarVendedoras();
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    }
  }

  async function restaurarVendedora(v) {
    if (!confirm(`¿Restaurar a "${v.nombre}"?`)) return;
    try {
      const { data, error } = await supabase.functions.invoke(
        "restaurar-vendedora",
        { body: { id: v.id } }
      );
      if (error) throw error;
      setMensaje({ tipo: "ok", texto: "Vendedor/a restaurado correctamente." });
      await cargarVendedoras();
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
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
            <h2 className="section-title">Vendedor/a</h2>

            {/* Filtro por estado */}
            <div className="filtro-estado">
              <label htmlFor="filtro-estado">Filtrar por estado</label>
              <select
                id="filtro-estado"
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
              >
                <option value="activos">✅ Activos</option>
                <option value="inactivos">❌ Inactivos</option>
                <option value="todos">📋 Todos</option>
              </select>
            </div>

            <ul className="equipo-lista">
              {vendedorasFiltradas.map((v) => (
                <li
                  key={v.id}
                  className={`card equipo-card ${
                    v.activo === false ? "inactivo" : ""
                  }`}
                >
                  <div className="equipo-card-info">
                    <span className="equipo-nombre">{v.nombre}</span>
                    {v.activo === false && (
                      <span className="equipo-badge-inactivo">Inactivo</span>
                    )}
                  </div>
                  <div className="equipo-card-actions">
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => setVendedoraDetalles(v)}
                    >
                      Ver detalles
                    </button>
                    {v.activo === false ? (
                      <button
                        className="btn-secondary btn-sm"
                        onClick={() => restaurarVendedora(v)}
                      >
                        Restaurar
                      </button>
                    ) : (
                      <>
                        <button
                          className="btn-secondary btn-sm"
                          onClick={() => setVendedoraEditar(v)}
                        >
                          Editar
                        </button>
                        <button
                          className="btn-danger btn-sm"
                          onClick={() => borrarVendedora(v)}
                        >
                          Borrar
                        </button>
                      </>
                    )}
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