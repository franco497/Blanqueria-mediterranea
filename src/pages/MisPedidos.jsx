import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRol } from "../hooks/useRol";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { formatearPrecio } from "../lib/productos";
import { Footer } from "../components/Footer";
import { AppHeader } from "../components/AppHeader";
import { usePagination } from "../hooks/usePagination";
import { generarPDFHistorialVentas } from "../services/historialVentasService";
import { listarEntregas } from "../services/entregasService";
import { ModalDetallePedido } from "../components/ModalDetallePedido";
import {
  calcularLiquidacion,
  rangoMesCalendario,
  formatearMoneda,
} from "../lib/comisiones";

const PEDIDOS_POR_PAGINA = 10;

function mesActualISO() {
  return new Date().toISOString().slice(0, 7);
}

export function MisPedidos() {
  const rol = useRol("ventas");
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [pedidos, setPedidos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [periodo, setPeriodo] = useState(mesActualISO());
  const [entregas, setEntregas] = useState([]);
  const [cargandoEntregas, setCargandoEntregas] = useState(false);
  const [pedidoDetalle, setPedidoDetalle] = useState(null);

  async function cargar() {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("pedidos")
        .select(
          "id, vendedora, nota, estado, created_at, pedido_items(id, nombre, precio, cantidad)",
        )
        .eq("vendedora", profile?.nombre ?? "")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setPedidos(data ?? []);
    } catch (e) {
      console.error(e);
      setMensaje({
        tipo: "error",
        texto: "No se pudo cargar tu historial.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (rol === "ventas" && profile?.nombre) cargar();
  }, [rol, profile?.nombre]);

  const rango = useMemo(() => {
    const [year, month] = periodo.split("-").map(Number);
    return rangoMesCalendario(new Date(year, month - 1, 15));
  }, [periodo]);

  useEffect(() => {
    if (rol !== "ventas" || !profile?.nombre) return;
    (async () => {
      setCargandoEntregas(true);
      try {
        const data = await listarEntregas(profile.nombre, rango);
        setEntregas(data);
      } catch (e) {
        console.error(e);
      } finally {
        setCargandoEntregas(false);
      }
    })();
  }, [rol, profile?.nombre, rango]);

  const entregadosDelPeriodo = useMemo(() => {
    return pedidos.filter((p) => {
      if (p.estado !== "entregado") return false;
      const f = new Date(p.created_at).toISOString().slice(0, 10);
      return f >= rango.desde && f <= rango.hasta;
    });
  }, [pedidos, rango]);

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

  const pedidosFiltrados = useMemo(() => {
    if (filtroEstado === "todos") return pedidos;
    return pedidos.filter((p) => p.estado === filtroEstado);
  }, [pedidos, filtroEstado]);

  const {
    currentPage,
    totalPages,
    currentItems: pedidosPaginados,
    nextPage,
    prevPage,
  } = usePagination(pedidosFiltrados, PEDIDOS_POR_PAGINA);

  function exportarPDF() {
    generarPDFHistorialVentas(pedidosFiltrados, {
      vendedora: profile?.nombre ?? "Vendedora",
      periodo: new Date(periodo + "-15").toLocaleDateString("es-AR", {
        month: "long",
        year: "numeric",
      }),
      liquidacion,
      entregas,
    });
  }

  if (rol !== "ventas") return null;

  return (
    <div className="mis-pedidos-page">
      <div className="app-layout">
        <AppHeader />

        <main className="page-content">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => navigate("/pedidos")}
          >
            ← Volver a pedir
          </button>

          <div className="mis-pedidos-title-row">
            <div>
              <h1 className="page-title">Mi historial de ventas</h1>
              <p className="page-subtitle">
                Todos los pedidos que enviaste, del más nuevo al más viejo.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={exportarPDF}
              disabled={pedidosFiltrados.length === 0}
            >
              📄 Exportar PDF
            </button>
          </div>

          {mensaje ? (
            <p className={`form-msg form-msg-${mensaje.tipo}`}>
              {mensaje.texto}
            </p>
          ) : null}

          {/* Filtros: período + estado */}
          <div className="mis-pedidos-filtros">
            <div className="filtro-categoria">
              <label htmlFor="filtro-periodo">Período</label>
              <input
                id="filtro-periodo"
                type="month"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value)}
              />
            </div>
            <div className="filtro-categoria">
              <br />
              <label htmlFor="filtro-estado-historial">
                Filtrar por estado
              </label>
              <br />
              <select
                id="filtro-estado-historial"
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
              >
                <option value="todos">📋 Todos</option>
                <option value="pendiente">⏳ Pendiente</option>
                <option value="preparado">📦 Preparado</option>
                <option value="entregado">✅ Entregado</option>
              </select>
            </div>
          </div>

          <br />

          {/* Cards de liquidación */}
          <div className="liquidacion-cards">
            <div className="liquidacion-card">
              <span>Total vendido (entregados)</span>
              <strong>{formatearMoneda(subtotalPeriodo)}</strong>
            </div>
            <div className="liquidacion-card">
              <span>
                Ganancia estimada ({Math.round(liquidacion.tasa * 100)}%)
              </span>
              <strong>{formatearMoneda(liquidacion.gananciaVendedor)}</strong>
            </div>
            <div className="liquidacion-card">
              <span>A pagar al admin</span>
              <strong>{formatearMoneda(liquidacion.netoAdmin)}</strong>
            </div>
            <div className="liquidacion-card">
              <span>Entregas realizadas</span>
              <strong>{formatearMoneda(liquidacion.totalEntregado)}</strong>
            </div>
            <div
              className={`liquidacion-card liquidacion-card--saldo ${
                liquidacion.saldoPendiente > 0
                  ? "liquidacion-card--pendiente"
                  : "liquidacion-card--saldado"
              }`}
            >
              <span>Saldo pendiente</span>
              <strong>{formatearMoneda(liquidacion.saldoPendiente)}</strong>
            </div>
          </div>

          {isLoading ? (
            <p className="muted">Cargando historial…</p>
          ) : pedidosFiltrados.length === 0 ? (
            <p className="muted">
              {filtroEstado === "todos"
                ? "Todavía no hiciste ningún pedido."
                : "No hay pedidos con ese estado."}
            </p>
          ) : (
            <>
              <div className="stock-tabla-wrapper mis-pedidos-tabla-wrapper">
                <table className="stock-tabla mis-pedidos-tabla">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Productos</th>
                      <th className="mis-pedidos-col-total">Total</th>
                      <th className="mis-pedidos-col-estado">Estado</th>
                      <th>Nota</th>
                      <th className="mis-pedidos-col-acciones">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pedidosPaginados.map((pedido) => {
                      const total = pedido.pedido_items.reduce(
                        (acc, i) => acc + Number(i.precio) * i.cantidad,
                        0,
                      );
                      return (
                        <tr key={pedido.id}>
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
                            className="mis-pedidos-col-total"
                            data-label="Total"
                          >
                            <span className="pedido-total-inline">
                              {formatearPrecio(total)}
                            </span>
                          </td>
                          <td
                            className="mis-pedidos-col-estado"
                            data-label="Estado"
                          >
                            <span
                              className={`mis-pedidos-estado mis-pedidos-estado--${pedido.estado}`}
                            >
                              {pedido.estado}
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
                            className="mis-pedidos-col-acciones"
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

              {totalPages > 1 ? (
                <div className="pagination">
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={prevPage}
                    disabled={currentPage === 1}
                  >
                    ← Anterior
                  </button>
                  <span className="pagination-info">
                    Página {currentPage} de {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={nextPage}
                    disabled={currentPage === totalPages}
                  >
                    Siguiente →
                  </button>
                </div>
              ) : null}
            </>
          )}
          <br />
          {/* Entregas registradas (solo lectura) */}
          <section className="mis-pedidos-entregas">
            <h2 className="section-title">Entregas registradas</h2>
            <br />
            <p className="muted small">
              Pagos que registró Clarisa a tu favor en este período.
            </p>
            <br />
            {cargandoEntregas ? (
              <p className="muted">Cargando entregas…</p>
            ) : entregas.length === 0 ? (
              <p className="muted small">
                No hay entregas registradas en el período.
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
                        <td className="entregas-col-total" data-label="Monto">
                          {formatearMoneda(e.monto)}
                        </td>
                        <td data-label="Nota">
                          {e.nota ? e.nota : <span className="muted">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
        <Footer />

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
