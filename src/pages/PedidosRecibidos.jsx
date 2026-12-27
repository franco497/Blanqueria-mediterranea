import { useEffect, useState, useMemo } from "react";
import { useRol } from "../hooks/useRol";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { formatearPrecio } from "../lib/productos";
import { BackButton } from "../components/BackButton";
import { Footer } from "../components/Footer";
import { AppHeader } from "../components/AppHeader";
import { usePagination } from "../hooks/usePagination";
import { ModalRegistrarEntrega } from "../components/ModalRegistrarEntrega";
import { listarEntregas, borrarEntrega } from "../services/entregasService";
import {
  calcularLiquidacion,
  rangoMesCalendario,
  formatearMoneda,
} from "../lib/comisiones";
import { ModalDetallePedido } from "../components/ModalDetallePedido";

const ESTADOS = ["pendiente", "preparado", "entregado"];

const COLORES = {
  pendiente: "#b23b3b",
  preparado: "#b8860b",
  entregado: "#1f6b3b",
};

const PEDIDOS_POR_PAGINA = 4;

function mesActualISO() {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

export function PedidosRecibidos() {
  const rol = useRol("admin");
  const { signOut, profile } = useAuth();
  const [pedidos, setPedidos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [editando, setEditando] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [filtroVendedora, setFiltroVendedora] = useState("todas");
  const [periodo, setPeriodo] = useState(mesActualISO());
  const [entregas, setEntregas] = useState([]);
  const [cargandoEntregas, setCargandoEntregas] = useState(false);
  const [modalEntrega, setModalEntrega] = useState(null); // { vendedora } o null
  const [entregaEditando, setEntregaEditando] = useState(null);
  const [mensajeEntrega, setMensajeEntrega] = useState(null);
  const [pedidoDetalle, setPedidoDetalle] = useState(null);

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

  // Rango del mes seleccionado
  const rango = useMemo(() => {
    const [year, month] = periodo.split("-").map(Number);
    return rangoMesCalendario(new Date(year, month - 1, 15));
  }, [periodo]);

  // Cargar entregas cuando cambia vendedora o período
  useEffect(() => {
    if (rol !== "admin") return;
    if (filtroVendedora === "todas") {
      setEntregas([]);
      return;
    }
    (async () => {
      setCargandoEntregas(true);
      try {
        const data = await listarEntregas(filtroVendedora, rango);
        setEntregas(data);
      } catch (e) {
        console.error(e);
        setMensajeEntrega({
          tipo: "error",
          texto: "No se pudieron cargar las entregas.",
        });
      } finally {
        setCargandoEntregas(false);
      }
    })();
  }, [rol, filtroVendedora, rango]);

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

  function abrirEdicion(pedido) {
    setEditando({
      id: pedido.id,
      vendedora: pedido.vendedora,
      nota: pedido.nota ?? "",
      estado: pedido.estado,
      items: pedido.pedido_items.map((i) => ({
        id: i.id,
        nombre: i.nombre,
        precio: Number(i.precio),
        cantidad: i.cantidad,
      })),
    });
  }

  function cambiarCantidadItem(itemId, cantidad) {
    setEditando((prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.id === itemId
          ? { ...i, cantidad: Math.max(1, Number(cantidad) || 1) }
          : i,
      ),
    }));
  }

  async function guardarEdicion() {
    if (!editando) return;
    setGuardando(true);
    try {
      const { error: pedidoError } = await supabase
        .from("pedidos")
        .update({
          nota: editando.nota.trim(),
          estado: editando.estado,
        })
        .eq("id", editando.id);
      if (pedidoError) throw pedidoError;

      const items = editando.items.map((i) => ({
        item_id: i.id,
        cantidad: i.cantidad,
      }));

      const { error } = await supabase.rpc("actualizar_pedido", {
        _pedido_id: editando.id,
        _items: items,
      });
      if (error) throw error;

      setEditando(null);
      await cargar();
      setMensaje({ tipo: "ok", texto: "Pedido actualizado." });
    } catch (e) {
      console.error(e);
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(id) {
    if (!confirm("¿Borrar este pedido? El stock se devolverá a los productos."))
      return;
    try {
      const { data, error } = await supabase.rpc("cancelar_pedido", {
        _pedido_id: id,
      });
      if (error) throw error;
      setPedidos((prev) => prev.filter((p) => p.id !== id));
      setMensaje({
        tipo: "ok",
        texto: `Pedido borrado. Stock devuelto a ${data.productosDevueltos} productos.`,
      });
    } catch (e) {
      console.error(e);
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  async function eliminarEntrega(entrega) {
    if (!confirm(`¿Borrar la entrega de ${formatearMoneda(entrega.monto)}?`))
      return;
    try {
      await borrarEntrega(entrega.id);
      setEntregas((prev) => prev.filter((e) => e.id !== entrega.id));
      setMensajeEntrega({ tipo: "ok", texto: "Entrega borrada." });
    } catch (e) {
      console.error(e);
      setMensajeEntrega({ tipo: "error", texto: e.message });
    }
  }

  function abrirModalEntrega(vendedora) {
    setEntregaEditando(null);
    setModalEntrega({ vendedora });
  }

  function abrirEdicionEntrega(entrega) {
    setEntregaEditando(entrega);
    setModalEntrega({ vendedora: entrega.vendedora });
  }

  function cerrarModalEntrega() {
    setModalEntrega(null);
    setEntregaEditando(null);
  }

  async function onEntregaGuardada() {
    if (filtroVendedora === "todas") return;
    try {
      const data = await listarEntregas(filtroVendedora, rango);
      setEntregas(data);
      setMensajeEntrega({ tipo: "ok", texto: "Entrega guardada." });
    } catch (e) {
      console.error(e);
    }
  }

  const pendientes = useMemo(
    () => pedidos.filter((p) => p.estado !== "entregado"),
    [pedidos],
  );

  const entregados = useMemo(
    () => pedidos.filter((p) => p.estado === "entregado"),
    [pedidos],
  );

  const vendedorasEntregados = useMemo(() => {
    const set = new Set(entregados.map((p) => p.vendedora));
    return [...set].sort();
  }, [entregados]);

  const entregadosFiltrados = useMemo(() => {
    if (filtroVendedora === "todas") return entregados;
    return entregados.filter((p) => p.vendedora === filtroVendedora);
  }, [entregados, filtroVendedora]);

  // Liquidación del período para la vendedora filtrada
  const entregadosDelPeriodo = useMemo(() => {
    if (filtroVendedora === "todas") return [];
    return entregadosFiltrados.filter((p) => {
      const f = new Date(p.created_at).toISOString().slice(0, 10);
      return f >= rango.desde && f <= rango.hasta;
    });
  }, [entregadosFiltrados, rango, filtroVendedora]);

  const subtotalPeriodo = useMemo(
    () =>
      entregadosDelPeriodo.reduce(
        (acc, p) =>
          acc +
          p.pedido_items.reduce((s, i) => s + Number(i.precio) * i.cantidad, 0),
        0,
      ),
    [entregadosDelPeriodo],
  );

  const liquidacion = useMemo(
    () => calcularLiquidacion({ subtotal: subtotalPeriodo, entregas }),
    [subtotalPeriodo, entregas],
  );

  const {
    currentPage: pagePendientes,
    totalPages: totalPagesPendientes,
    currentItems: pendientesPaginados,
    nextPage: nextPendientes,
    prevPage: prevPendientes,
  } = usePagination(pendientes, PEDIDOS_POR_PAGINA);

  const {
    currentPage: pageEntregados,
    totalPages: totalPagesEntregados,
    currentItems: entregadosPaginados,
    nextPage: nextEntregados,
    prevPage: prevEntregados,
  } = usePagination(entregadosFiltrados, PEDIDOS_POR_PAGINA);

  if (rol !== "admin") return null;

  return (
    <div className="pedidos-recibidos-page">
      <div className="app-layout">
        <AppHeader />

        <main className="page-content">
          <BackButton label="Volver" to="/panel" />
          <h1 className="page-title">Pedidos recibidos</h1>
          <p className="page-subtitle">
            Pedidos enviados por los equipos, del más nuevo al más viejo.
          </p>

          {mensaje ? (
            <p className={`form-msg form-msg-${mensaje.tipo}`}>
              {mensaje.texto}
            </p>
          ) : null}

          {isLoading ? (
            <p className="muted">Cargando pedidos…</p>
          ) : pendientes.length === 0 ? (
            <p className="muted">
              No hay pedidos pendientes ni en preparación.
            </p>
          ) : (
            <>
              <ul className="pedidos-lista">
                {pendientesPaginados.map((pedido) => {
                  const total = pedido.pedido_items.reduce(
                    (acc, i) => acc + Number(i.precio) * i.cantidad,
                    0,
                  );
                  return (
                    <li key={pedido.id} className="card pedido-card">
                      <div className="pedido-head">
                        <div>
                          <h2 className="pedido-vendedora">
                            {pedido.vendedora}
                          </h2>
                          <p className="muted small">
                            {new Date(pedido.created_at).toLocaleString(
                              "es-AR",
                            )}
                          </p>
                        </div>
                        <div className="pedido-acciones">
                          <button
                            className="btn-secondary btn-sm"
                            onClick={() => abrirEdicion(pedido)}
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

                      <div className="pedido-estados">
                        {ESTADOS.map((estado) => {
                          const activo = pedido.estado === estado;
                          return (
                            <button
                              key={estado}
                              className={`btn-sm ${activo ? "estado-activo" : "btn-outline"}`}
                              style={
                                activo
                                  ? {
                                      background: COLORES[estado],
                                      color: "#fff",
                                    }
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
                              {formatearPrecio(
                                Number(item.precio) * item.cantidad,
                              )}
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

              {totalPagesPendientes > 1 ? (
                <div className="pagination">
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={prevPendientes}
                    disabled={pagePendientes === 1}
                  >
                    ← Anterior
                  </button>
                  <span className="pagination-info">
                    Página {pagePendientes} de {totalPagesPendientes}
                  </span>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={nextPendientes}
                    disabled={pagePendientes === totalPagesPendientes}
                  >
                    Siguiente →
                  </button>
                </div>
              ) : null}
            </>
          )}

          <section className="entregas-section">
            <div className="entregas-header">
              <div>
                <h2 className="section-title">Registro de entregas</h2>
                <br />
                <p className="muted small">
                  Historial de pedidos entregados, del más reciente al más
                  viejo.
                </p>
              </div>
              <div className="entregas-filtros">
                <div className="filtro-vendedora">
                  <label htmlFor="filtro-vendedora">Filtrar por equipo</label>
                  <select
                    id="filtro-vendedora"
                    value={filtroVendedora}
                    onChange={(e) => setFiltroVendedora(e.target.value)}
                  >
                    <option value="todas">Todos los equipos</option>
                    {vendedorasEntregados.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filtro-vendedora">
                  <label htmlFor="filtro-periodo">Período</label>
                  <input
                    id="filtro-periodo"
                    type="month"
                    value={periodo}
                    onChange={(e) => setPeriodo(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {filtroVendedora !== "todas" ? (
              <>
                <div className="liquidacion-cards">
                  <div className="liquidacion-card">
                    <span>Subtotal bruto</span>
                    <strong>{formatearMoneda(subtotalPeriodo)}</strong>
                  </div>
                  <div className="liquidacion-card">
                    <span>
                      Ganancia vendedora ({Math.round(liquidacion.tasa * 100)}%)
                    </span>
                    <strong>
                      {formatearMoneda(liquidacion.gananciaVendedor)}
                    </strong>
                  </div>
                  <div className="liquidacion-card">
                    <span>Neto admin</span>
                    <strong>{formatearMoneda(liquidacion.netoAdmin)}</strong>
                  </div>
                  <div className="liquidacion-card">
                    <span>Total entregado</span>
                    <strong>
                      {formatearMoneda(liquidacion.totalEntregado)}
                    </strong>
                  </div>
                  <div
                    className={`liquidacion-card liquidacion-card--saldo ${
                      liquidacion.saldoPendiente > 0
                        ? "liquidacion-card--pendiente"
                        : "liquidacion-card--saldado"
                    }`}
                  >
                    <span>Saldo pendiente</span>
                    <strong>
                      {formatearMoneda(liquidacion.saldoPendiente)}
                    </strong>
                  </div>
                </div>

                <div className="entregas-subsection">
                  <div className="entregas-subsection-header">
                    <h3 className="subsection-title">Entregas del período</h3>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => abrirModalEntrega(filtroVendedora)}
                    >
                      + Registrar entrega
                    </button>
                  </div>

                  {mensajeEntrega ? (
                    <p className={`form-msg form-msg-${mensajeEntrega.tipo}`}>
                      {mensajeEntrega.texto}
                    </p>
                  ) : null}
                  <br />

                  {cargandoEntregas ? (
                    <p className="muted">Cargando entregas…</p>
                  ) : entregas.length === 0 ? (
                    <p className="muted small">
                      No hay entregas registradas para este equipo en el
                      período.
                    </p>
                  ) : (
                    <div className="stock-tabla-wrapper entregas-tabla-wrapper">
                      <table className="stock-tabla entregas-tabla">
                        <thead>
                          <tr>
                            <th>Fecha</th>
                            <th>Método</th>
                            <th className="entregas-col-total">Monto</th>
                            <th>Nota</th>
                            <th className="entregas-col-acciones">Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {entregas.map((e) => (
                            <tr key={e.id}>
                              <td data-label="Fecha">
                                {new Date(
                                  e.fecha_entrega + "T12:00:00",
                                ).toLocaleDateString("es-AR")}
                              </td>
                              <td data-label="Método">
                                {e.metodo === "transferencia"
                                  ? "Transferencia"
                                  : "Efectivo"}
                              </td>
                              <td
                                className="entregas-col-total"
                                data-label="Monto"
                              >
                                {formatearMoneda(e.monto)}
                              </td>
                              <td data-label="Nota">
                                {e.nota ? (
                                  e.nota
                                ) : (
                                  <span className="muted">—</span>
                                )}
                              </td>
                              <td
                                className="entregas-col-acciones"
                                data-label="Acciones"
                              >
                                <button
                                  className="btn-secondary btn-sm"
                                  onClick={() => abrirEdicionEntrega(e)}
                                >
                                  Editar
                                </button>
                                <button
                                  className="btn-danger btn-sm"
                                  onClick={() => eliminarEntrega(e)}
                                >
                                  Borrar
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="muted small">
                Elegí un equipo para ver la liquidación y las entregas.
              </p>
            )}
            <br />

            {entregadosFiltrados.length === 0 ? (
              <p className="muted">
                {filtroVendedora === "todas"
                  ? "Todavía no hay entregas registradas."
                  : `No hay entregas de "${filtroVendedora}".`}
              </p>
            ) : (
              <>
                <div className="stock-tabla-wrapper entregas-tabla-wrapper">
                  <table className="stock-tabla entregas-tabla">
                    <thead>
                      <tr>
                        <th>Equipo</th>
                        <th>Fecha</th>
                        <th>Productos</th>
                        <th className="entregas-col-total">Total</th>
                        <th>Nota</th>
                        <th className="entregas-col-acciones">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entregadosPaginados.map((pedido) => {
                        const total = pedido.pedido_items.reduce(
                          (acc, i) => acc + Number(i.precio) * i.cantidad,
                          0,
                        );
                        return (
                          <tr key={pedido.id}>
                            <td
                              className="entregas-col-equipo"
                              data-label="Equipo"
                            >
                              {pedido.vendedora}
                            </td>
                            <td data-label="Fecha">
                              {new Date(pedido.created_at).toLocaleString(
                                "es-AR",
                              )}
                            </td>
                            <td data-label="Productos">
                              {pedido.pedido_items
                                .map((i) => `${i.cantidad} × ${i.nombre}`)
                                .join(", ")}
                            </td>
                            <td
                              className="entregas-col-total"
                              data-label="Total"
                            >
                              <span className="pedido-total-inline">
                                {formatearPrecio(total)}
                              </span>
                            </td>
                            <td data-label="Nota">
                              {pedido.nota ? (
                                pedido.nota
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </td>
                            <td
                              className="entregas-col-acciones"
                              data-label="Acciones"
                            >
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => setPedidoDetalle(pedido)}
                              >
                                Ver detalle
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPagesEntregados > 1 ? (
                  <div className="pagination">
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={prevEntregados}
                      disabled={pageEntregados === 1}
                    >
                      ← Anterior
                    </button>
                    <span className="pagination-info">
                      Página {pageEntregados} de {totalPagesEntregados}
                    </span>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={nextEntregados}
                      disabled={pageEntregados === totalPagesEntregados}
                    >
                      Siguiente →
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </main>
        <Footer />

        {/* Modal de edición del pedido */}
        {editando ? (
          <div className="modal-overlay" onClick={() => setEditando(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">Editar pedido</h2>
                <button
                  className="modal-close"
                  onClick={() => setEditando(null)}
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>

              <div className="modal-body">
                <div className="form-field">
                  <label>Vendedora</label>
                  <input
                    value={editando.vendedora}
                    disabled
                    className="modal-readonly"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="edit-nota">Nota</label>
                  <textarea
                    id="edit-nota"
                    rows={2}
                    value={editando.nota}
                    onChange={(e) =>
                      setEditando({ ...editando, nota: e.target.value })
                    }
                    placeholder="Nota del pedido"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="edit-estado">Estado</label>
                  <select
                    id="edit-estado"
                    value={editando.estado}
                    onChange={(e) =>
                      setEditando({ ...editando, estado: e.target.value })
                    }
                  >
                    <option value="pendiente">Pendiente</option>
                    <option value="preparado">Preparado</option>
                    <option value="entregado">Entregado</option>
                  </select>
                </div>

                <div className="modal-items">
                  <label>Productos</label>
                  <ul className="modal-items-list">
                    {editando.items.map((item) => (
                      <li key={item.id} className="modal-item">
                        <span className="modal-item-nombre">{item.nombre}</span>
                        <div className="modal-item-cantidad">
                          <input
                            type="number"
                            min="1"
                            value={item.cantidad}
                            onChange={(e) =>
                              cambiarCantidadItem(item.id, e.target.value)
                            }
                          />
                          <span className="muted small">
                            × {formatearPrecio(item.precio)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  className="btn-outline"
                  onClick={() => setEditando(null)}
                  disabled={guardando}
                >
                  Cancelar
                </button>
                <button
                  className="btn-primary"
                  onClick={guardarEdicion}
                  disabled={guardando}
                >
                  {guardando ? "Guardando…" : "Guardar cambios"}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Modal de entrega */}
        {modalEntrega ? (
          <ModalRegistrarEntrega
            vendedora={modalEntrega.vendedora}
            entrega={entregaEditando}
            onClose={cerrarModalEntrega}
            onGuardado={onEntregaGuardada}
          />
        ) : null}

        {/* Modal de detalle de pedido */}
        {pedidoDetalle ? (
          <ModalDetallePedido
            pedido={pedidoDetalle}
            onClose={() => setPedidoDetalle(null)}
          />
        ) : null}
      </div>
    </div>
  );
}
