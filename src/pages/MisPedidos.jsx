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

const PEDIDOS_POR_PAGINA = 10;

export function MisPedidos() {
  const rol = useRol("ventas");
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [pedidos, setPedidos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [filtroEstado, setFiltroEstado] = useState("todos");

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
      totalPedidos: pedidosFiltrados.length,
      totalMonto: pedidosFiltrados.reduce(
        (acc, p) =>
          acc +
          p.pedido_items.reduce(
            (s, i) => s + Number(i.precio) * i.cantidad,
            0,
          ),
        0,
      ),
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

          <div className="filtro-categoria">
            <label htmlFor="filtro-estado-historial">
              Filtrar por estado
            </label>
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
          <br />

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
        </main>
        <Footer />
      </div>
    </div>
  );
}