import { useEffect, useMemo, useState } from "react";
import { useRol } from "../hooks/useRol";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { BackButton } from "../components/BackButton";
import { Footer } from "../components/Footer";
import { usePagination } from "../hooks/usePagination";
import { AppHeader } from "../components/AppHeader";
import { listarCategoriasActivas } from "../services/categoriasService";

const ESTADOS_STOCK = [
  { value: "todos", label: "📋 Todos" },
  { value: "con-stock", label: "✅ Con stock" },
  { value: "bajo-stock", label: "⚠️ Bajo stock" },
  { value: "agotados", label: "❌ Agotados" },
];

const PRODUCTOS_POR_PAGINA = 10;

export function Stock() {
  const rol = useRol("admin");
  const { signOut, profile } = useAuth();

  const [productos, setProductos] = useState([]);
  const [categoriasActivas, setCategoriasActivas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [productoEditando, setProductoEditando] = useState(null);
  const [stockEdit, setStockEdit] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("productos")
        .select("id, nombre, categoria, categoria_id, stock, precio")
        .order("nombre");
      if (error) throw error;
      setProductos(data ?? []);
    } catch (e) {
      console.error(e);
      setMensaje({ tipo: "error", texto: "No se pudo cargar el stock." });
    } finally {
      setIsLoading(false);
    }
  }

  async function cargarCategorias() {
    try {
      const data = await listarCategoriasActivas();
      setCategoriasActivas(data);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    if (rol === "admin") {
      cargar();
      cargarCategorias();
    }
  }, [rol]);

  // Mapa id → nombre para mostrar en tabla y modal
  const categoriasPorId = useMemo(() => {
    const map = new Map();
    categoriasActivas.forEach((c) => map.set(c.id, c.nombre));
    // Fallback: categorías de productos que no estén en activas
    productos.forEach((p) => {
      if (p.categoria_id && !map.has(p.categoria_id) && p.categoria) {
        map.set(p.categoria_id, p.categoria);
      }
    });
    return map;
  }, [categoriasActivas, productos]);

  // Categorías para el filtro: activas + las que tengan productos
  const categoriasParaFiltro = useMemo(() => {
    const ids = new Set();
    productos.forEach((p) => {
      if (p.categoria_id) ids.add(p.categoria_id);
    });
    const lista = [];
    ids.forEach((id) => {
      const nombre = categoriasPorId.get(id);
      if (nombre) lista.push({ id, nombre });
    });
    lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
    return lista;
  }, [productos, categoriasPorId]);

  const busquedaActiva = busqueda.trim().length > 0;

  // Productos filtrados
  const productosFiltrados = useMemo(() => {
    let filtrados = [...productos];

    if (filtroCategoria !== "todas") {
      filtrados = filtrados.filter((p) => p.categoria_id === filtroCategoria);
    }

    if (filtroEstado === "con-stock") {
      filtrados = filtrados.filter((p) => (p.stock || 0) > 5);
    } else if (filtroEstado === "bajo-stock") {
      filtrados = filtrados.filter(
        (p) => (p.stock || 0) > 0 && (p.stock || 0) <= 5,
      );
    } else if (filtroEstado === "agotados") {
      filtrados = filtrados.filter((p) => (p.stock || 0) === 0);
    }

    if (busqueda.trim()) {
      const term = busqueda.toLowerCase().trim();
      filtrados = filtrados.filter((p) =>
        p.nombre.toLowerCase().includes(term),
      );
    }

    return filtrados.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [productos, busqueda, filtroCategoria, filtroEstado]);

  // Paginación
  const {
    currentPage,
    totalPages,
    currentItems: productosPaginados,
    nextPage,
    prevPage,
  } = usePagination(productosFiltrados, PRODUCTOS_POR_PAGINA);

  // Contadores
  const contadores = useMemo(() => {
    return {
      total: productos.length,
      agotados: productos.filter((p) => (p.stock || 0) === 0).length,
      bajoStock: productos.filter(
        (p) => (p.stock || 0) > 0 && (p.stock || 0) <= 5,
      ).length,
    };
  }, [productos]);

  function getEstadoStock(p) {
    const stock = p.stock || 0;
    if (stock === 0) return { clase: "agotado", texto: "❌ Agotado" };
    if (stock <= 5) return { clase: "bajo", texto: "⚠️ Bajo stock" };
    return { clase: "ok", texto: "✅ Con stock" };
  }

  function nombreCategoria(p) {
    if (p.categoria_id) {
      return categoriasPorId.get(p.categoria_id) ?? "Sin categoría";
    }
    return p.categoria || "Sin categoría";
  }

  function abrirAjuste(p) {
    setProductoEditando(p);
    setStockEdit(String(p.stock ?? 0));
  }

  function cerrarAjuste() {
    setProductoEditando(null);
    setStockEdit("");
  }

  async function guardarAjuste() {
    if (!productoEditando) return;
    const nuevoStock = parseInt(stockEdit, 10);
    if (isNaN(nuevoStock) || nuevoStock < 0) {
      setMensaje({
        tipo: "error",
        texto: "El stock debe ser un número mayor o igual a 0.",
      });
      return;
    }
    setGuardando(true);
    try {
      const { error } = await supabase
        .from("productos")
        .update({ stock: nuevoStock, updated_at: new Date().toISOString() })
        .eq("id", productoEditando.id);
      if (error) throw error;
      setProductos((prev) =>
        prev.map((p) =>
          p.id === productoEditando.id ? { ...p, stock: nuevoStock } : p,
        ),
      );
      setMensaje({
        tipo: "ok",
        texto: `Stock de "${productoEditando.nombre}" ajustado a ${nuevoStock}.`,
      });
      cerrarAjuste();
    } catch (e) {
      console.error(e);
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  }

  if (rol !== "admin") return null;

  return (
    <div className="stock-page">
      <div className="app-layout">
        <AppHeader />

        <main className="page-content">
          <BackButton label="Volver" to="/panel" />
          <h1 className="page-title">Control de stock</h1>
          <p className="page-subtitle">
            Visualizá y ajustá el stock de todos los productos.
          </p>

          {mensaje ? (
            <p className={`form-msg form-msg-${mensaje.tipo}`}>
              {mensaje.texto}
            </p>
          ) : null}

          {/* Resumen de stock */}
          <div className="stock-resumen">
            {contadores.agotados > 0 && (
              <span className="stock-badge stock-badge--agotado">
                {contadores.agotados} agotados
              </span>
            )}
            {contadores.bajoStock > 0 && (
              <span className="stock-badge stock-badge--bajo">
                {contadores.bajoStock} bajo stock
              </span>
            )}
            <span className="stock-badge stock-badge--ok">
              {contadores.total} productos
            </span>
          </div>

          {/* Filtros */}
          <div className="stock-filtros">
            <div className="stock-filtro-busqueda">
              <label htmlFor="busqueda">Buscar producto</label>
              <input
                id="busqueda"
                type="text"
                placeholder="🔍 Buscar por nombre..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            <div className="filtro-categoria">
              <label htmlFor="stock-categoria-filtro">Categoría</label>
              <select
                id="stock-categoria-filtro"
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                disabled={busquedaActiva}
              >
                <option value="todas">Todas las categorías</option>
                {categoriasParaFiltro.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nombre}
                  </option>
                ))}
              </select>
              {busquedaActiva && (
                <p className="muted small filtro-aviso">
                  Limpiá la búsqueda para filtrar por categoría.
                </p>
              )}
            </div>

            <div className="filtro-categoria">
              <label htmlFor="stock-estado-filtro">Estado</label>
              <select
                id="stock-estado-filtro"
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
              >
                {ESTADOS_STOCK.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Contador */}
          <p className="muted small stock-contador">
            Mostrando {productosPaginados.length} de {productosFiltrados.length}{" "}
            productos filtrados (total: {contadores.total})
          </p>

          {/* Tabla */}
          {isLoading ? (
            <p className="muted">Cargando stock…</p>
          ) : productosFiltrados.length === 0 ? (
            <p className="muted">
              No se encontraron productos con esos filtros.
            </p>
          ) : (
            <>
              <div className="stock-tabla-wrapper">
                <table className="stock-tabla">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Categoría</th>
                      <th className="stock-col-stock">Stock</th>
                      <th className="stock-col-estado">Estado</th>
                      <th className="stock-col-acciones">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productosPaginados.map((p) => {
                      const estado = getEstadoStock(p);
                      return (
                        <tr key={p.id}>
                          <td
                            className="stock-col-nombre"
                            data-label="Producto"
                          >
                            {p.nombre}
                          </td>
                          <td data-label="Categoría">
                            {nombreCategoria(p)}
                          </td>
                          <td
                            className={`stock-col-stock stock-stock--${estado.clase}`}
                            data-label="Stock"
                          >
                            {p.stock || 0}
                          </td>
                          <td className="stock-col-estado" data-label="Estado">
                            <span className={`stock-badge--${estado.clase}`}>
                              {estado.texto}
                            </span>
                          </td>
                          <td
                            className="stock-col-acciones"
                            data-label="Acciones"
                          >
                            <button
                              className="btn-secondary btn-sm"
                              onClick={() => abrirAjuste(p)}
                            >
                              Ajustar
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
        </main>
        <Footer />

        {/* Modal de ajuste de stock */}
        {productoEditando ? (
          <div className="modal-overlay" onClick={cerrarAjuste}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">Ajustar stock</h2>
                <button
                  className="modal-close"
                  onClick={cerrarAjuste}
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>
              <div className="modal-body">
                <p className="modal-field">
                  <strong>Producto:</strong> {productoEditando.nombre}
                </p>
                <p className="modal-field">
                  <strong>Categoría:</strong> {nombreCategoria(productoEditando)}
                </p>
                <p className="modal-field">
                  <strong>Stock actual:</strong> {productoEditando.stock || 0}
                </p>
                <div className="form-field">
                  <label htmlFor="stock-edit">Nuevo stock</label>
                  <input
                    id="stock-edit"
                    type="number"
                    min="0"
                    value={stockEdit}
                    onChange={(e) => setStockEdit(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  className="btn-outline"
                  onClick={cerrarAjuste}
                  disabled={guardando}
                >
                  Cancelar
                </button>
                <button
                  className="btn-primary"
                  onClick={guardarAjuste}
                  disabled={guardando}
                >
                  {guardando ? "Guardando…" : "Guardar cambios"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}