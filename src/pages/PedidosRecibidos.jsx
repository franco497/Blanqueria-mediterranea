import { useEffect, useState } from "react";
import { useRol } from "../hooks/useRol";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { formatearPrecio } from "../lib/productos";
import { BackButton } from "../components/BackButton";
import { Footer } from "../components/Footer";

const ESTADOS = ["pendiente", "preparado", "entregado"];

const COLORES = {
  pendiente: "#b23b3b",
  preparado: "#b8860b",
  entregado: "#1f6b3b",
};

export function PedidosRecibidos() {
  const rol = useRol("admin");
  const { signOut, profile } = useAuth();
  const [pedidos, setPedidos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [editando, setEditando] = useState(null); // {id, vendedora, nota}
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("pedidos")
        .select(
          "id, vendedora, nota, estado, created_at, pedido_items(id, nombre, precio, cantidad)",
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      setPedidos(data ?? []);
    } catch (e) {
      console.error(e);
      setMensaje({
        tipo: "error",
        texto: "No se pudieron cargar los pedidos.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (rol === "admin") cargar();
  }, [rol]);

  async function cambiarEstado(id, estado) {
    try {
      const { error } = await supabase
        .from("pedidos")
        .update({ estado })
        .eq("id", id);
      if (error) throw error;
      setPedidos((prev) =>
        prev.map((p) => (p.id === id ? { ...p, estado } : p)),
      );
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  async function guardarEdicion() {
    if (!editando) return;
    if (!editando.vendedora.trim()) {
      setMensaje({ tipo: "error", texto: "El nombre no puede quedar vacío." });
      return;
    }
    setGuardando(true);
    try {
      const { error } = await supabase
        .from("pedidos")
        .update({
          vendedora: editando.vendedora.trim(),
          nota: editando.nota.trim(),
        })
        .eq("id", editando.id);
      if (error) throw error;
      setEditando(null);
      await cargar();
      setMensaje({ tipo: "ok", texto: "Pedido actualizado." });
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(id) {
    if (!confirm("¿Borrar este pedido? Esta acción no se puede deshacer."))
      return;
    try {
      const { error } = await supabase.from("pedidos").delete().eq("id", id);
      if (error) throw error;
      setPedidos((prev) => prev.filter((p) => p.id !== id));
      setMensaje({ tipo: "ok", texto: "Pedido borrado." });
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  if (rol !== "admin") return null;

  const pendientes = pedidos.filter((p) => p.estado !== "entregado");
  const entregados = pedidos.filter((p) => p.estado === "entregado");

  return (
    <div className="app-layout">
      <header className="app-header">
        <div>
          <p className="brand-small">Blanquería</p>
          <h2 className="brand-title">Mediterránea</h2>
        </div>
        <div className="header-actions">
          {/*           <span className="muted small">
            Hola, {profile?.nombre || "Clarisa"}
          </span> */}
          <button className="btn-outline btn-sm" onClick={signOut}>
            Salir
          </button>
        </div>
      </header>

      <main className="page-content">
        <BackButton label="Volver" to="/panel" />
        <h1 className="page-title">Pedidos recibidos</h1>
        <p className="page-subtitle">
          Pedidos enviados por las vendedoras, del más nuevo al más viejo.
        </p>

        {mensaje ? (
          <p className={`form-msg form-msg-${mensaje.tipo}`}>{mensaje.texto}</p>
        ) : null}

        {isLoading ? (
          <p className="muted">Cargando pedidos…</p>
        ) : pendientes.length === 0 ? (
          <p className="muted">No hay pedidos pendientes ni en preparación.</p>
        ) : (
          <ul className="pedidos-lista">
            {pendientes.map((pedido) => {
              const total = pedido.pedido_items.reduce(
                (acc, i) => acc + Number(i.precio) * i.cantidad,
                0,
              );
              const estaEditando = editando?.id === pedido.id;
              return (
                <li key={pedido.id} className="card pedido-card">
                  <div className="pedido-head">
                    <div>
                      <h2 className="pedido-vendedora">{pedido.vendedora}</h2>
                      <p className="muted small">
                        {new Date(pedido.created_at).toLocaleString("es-AR")}
                      </p>
                    </div>
                    <div className="pedido-acciones">
                      <button
                        className="btn-secondary btn-sm"
                        onClick={() =>
                          setEditando({
                            id: pedido.id,
                            vendedora: pedido.vendedora,
                            nota: pedido.nota,
                          })
                        }
                      >
                        Modificar
                      </button>
                      <button
                        className="btn-danger btn-sm"
                        onClick={() => borrar(pedido.id)}
                      >
                        Borrar
                      </button>
                    </div>
                  </div>

                  {estaEditando ? (
                    <div className="pedido-edicion">
                      <div className="form-field">
                        <label htmlFor={`vendedora-${pedido.id}`}>
                          Vendedora
                        </label>
                        <input
                          id={`vendedora-${pedido.id}`}
                          value={editando.vendedora}
                          onChange={(e) =>
                            setEditando({
                              ...editando,
                              vendedora: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`nota-${pedido.id}`}>Nota</label>
                        <textarea
                          id={`nota-${pedido.id}`}
                          rows={2}
                          value={editando.nota}
                          onChange={(e) =>
                            setEditando({ ...editando, nota: e.target.value })
                          }
                        />
                      </div>
                      <div className="form-actions">
                        <button
                          className="btn-primary btn-sm"
                          onClick={guardarEdicion}
                          disabled={guardando}
                        >
                          {guardando ? "Guardando…" : "Guardar"}
                        </button>
                        <button
                          className="btn-outline btn-sm"
                          onClick={() => setEditando(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="pedido-estados">
                    {ESTADOS.map((estado) => {
                      const activo = pedido.estado === estado;
                      return (
                        <button
                          key={estado}
                          className={`btn-sm ${activo ? "estado-activo" : "btn-outline"}`}
                          style={
                            activo
                              ? { background: COLORES[estado], color: "#fff" }
                              : undefined
                          }
                          onClick={() => cambiarEstado(pedido.id, estado)}
                          disabled={activo}
                        >
                          {estado.charAt(0).toUpperCase() + estado.slice(1)}
                        </button>
                      );
                    })}
                  </div>

                  <ul className="pedido-items">
                    {pedido.pedido_items.map((item) => (
                      <li key={item.id} className="pedido-item">
                        <span>
                          {item.cantidad} × {item.nombre}
                        </span>
                        <span className="muted">
                          {formatearPrecio(Number(item.precio) * item.cantidad)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {pedido.nota ? (
                    <p className="muted small">Nota: {pedido.nota}</p>
                  ) : null}

                  <p className="pedido-total">
                    <span>Total</span>
                    <span>{formatearPrecio(total)}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        )}

        <section className="entregas-section">
          <h2 className="section-title">Registro de entregas</h2>
          <p className="muted small">
            Historial de pedidos entregados, del más reciente al más viejo.
          </p>

          {entregados.length === 0 ? (
            <p className="muted">Todavía no hay entregas registradas.</p>
          ) : (
            <ul className="pedidos-lista">
              {entregados.map((pedido) => {
                const total = pedido.pedido_items.reduce(
                  (acc, i) => acc + Number(i.precio) * i.cantidad,
                  0,
                );
                return (
                  <li key={pedido.id} className="card pedido-card entregado">
                    <div className="pedido-head">
                      <div>
                        <h3 className="pedido-vendedora">{pedido.vendedora}</h3>
                        <p className="muted small">
                          Entregado ·{" "}
                          {new Date(pedido.created_at).toLocaleString("es-AR")}
                        </p>
                      </div>
                      <span className="pedido-total-inline">
                        {formatearPrecio(total)}
                      </span>
                    </div>
                    <p className="muted small">
                      {pedido.pedido_items
                        .map((i) => `${i.cantidad} × ${i.nombre}`)
                        .join(", ")}
                    </p>
                    {pedido.nota ? (
                      <p className="muted small">Nota: {pedido.nota}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
