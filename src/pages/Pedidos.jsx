import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRol } from "../hooks/useRol";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { listarProductos, formatearPrecio } from "../lib/productos";
import { ProductImage } from "../components/ProductImage";
import { Footer } from "../components/Footer";
import { usePagination } from "../hooks/usePagination";
import { AppHeader } from "../components/AppHeader";
import { listarCategoriasActivas } from "../services/categoriasService";

const WHATSAPP_NUMERO = "5493465506227"; // ajustá si cambia
const PRODUCTOS_POR_PAGINA = 6; // 2 columnas x 3 filas

export function Pedidos() {
  const rol = useRol("ventas");
  const { signOut, profile } = useAuth();
  const navigate = useNavigate();

  const [productos, setProductos] = useState([]);
  const [categoriasActivas, setCategoriasActivas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cantidades, setCantidades] = useState({});
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [avisoWhatsapp, setAvisoWhatsapp] = useState(null);
  const [categoriaFiltro, setCategoriaFiltro] = useState("todas");
  const [busqueda, setBusqueda] = useState("");
  const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
  const [cantidadesEdit, setCantidadesEdit] = useState({});

  useEffect(() => {
    if (rol !== "ventas") return;
    (async () => {
      setIsLoading(true);
      try {
        const data = await listarProductos();
        setProductos(data);
      } catch (e) {
        console.error(e);
        setMensaje({ tipo: "error", texto: "No se pudo cargar el catálogo." });
      } finally {
        setIsLoading(false);
      }
    })();
    (async () => {
      try {
        const data = await listarCategoriasActivas();
        setCategoriasActivas(data);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [rol]);

  // Mapa id → nombre para mostrar en filtro
  const categoriasPorId = useMemo(() => {
    const map = new Map();
    categoriasActivas.forEach((c) => map.set(c.id, c.nombre));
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

  const productosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return productos.filter((p) => {
      const matchCategoria =
        categoriaFiltro === "todas" || p.categoria_id === categoriaFiltro;

      if (!matchCategoria) return false;
      if (!termino) return true;

      const nombre = (p.nombre || "").toLowerCase();
      const codigo = (p.codigo || "").toLowerCase();
      const descripcion = (p.descripcion || "").toLowerCase();

      return (
        nombre.includes(termino) ||
        codigo.includes(termino) ||
        descripcion.includes(termino)
      );
    });
  }, [productos, categoriaFiltro, busqueda]);

  const {
    currentPage,
    totalPages,
    currentItems: productosPaginados,
    nextPage,
    prevPage,
  } = usePagination(productosFiltrados, PRODUCTOS_POR_PAGINA);

  const seleccionados = useMemo(
    () => productos.filter((p) => (cantidades[p.id] ?? 0) > 0),
    [productos, cantidades],
  );

  const total = useMemo(
    () =>
      seleccionados.reduce(
        (acc, p) => acc + Number(p.precio) * (cantidades[p.id] ?? 0),
        0,
      ),
    [seleccionados, cantidades],
  );

  function cambiar(id, delta) {
    const stock = productos.find((p) => p.id === id)?.stock ?? 0;
    setCantidades((c) => {
      const actual = c[id] ?? 0;
      const nuevo = Math.min(stock, Math.max(0, actual + delta));
      return { ...c, [id]: nuevo };
    });
  }

  function cambiarEdit(id, delta) {
    const stock = productos.find((p) => p.id === id)?.stock ?? 0;
    setCantidadesEdit((c) => {
      const actual = c[id] ?? 0;
      const nuevo = Math.min(stock, Math.max(0, actual + delta));
      return { ...c, [id]: nuevo };
    });
  }

  function abrirModalEditar() {
    setCantidadesEdit({ ...cantidades });
    setModalEditarAbierto(true);
  }

  function cerrarModalEditar() {
    setModalEditarAbierto(false);
    setCantidadesEdit({});
  }

  function guardarEdicion() {
    const nuevas = {};
    Object.entries(cantidadesEdit).forEach(([id, cant]) => {
      if (cant > 0) nuevas[id] = cant;
    });
    setCantidades(nuevas);
    setModalEditarAbierto(false);
    setCantidadesEdit({});
  }

  function limpiarCarrito() {
    setCantidades({});
    setNota("");
    setAvisoWhatsapp(null);
  }

  async function enviar() {
    if (seleccionados.length === 0) {
      setMensaje({ tipo: "error", texto: "Elegí al menos un producto." });
      return;
    }
    setEnviando(true);
    setMensaje(null);
    setAvisoWhatsapp(null);

    try {
      const items = seleccionados.map((p) => ({
        producto_id: p.id,
        cantidad: cantidades[p.id] ?? 0,
      }));

      const { data, error } = await supabase.rpc("crear_pedido", {
        _nota: nota.trim(),
        _items: items,
      });
      if (error) throw error;

      if (data.stocks && data.stocks.length > 0) {
        setProductos((prev) =>
          prev.map((p) => {
            const cambio = data.stocks.find((s) => s.producto_id === p.id);
            return cambio ? { ...p, stock: cambio.stock_restante } : p;
          }),
        );
      }

      const lineas = seleccionados.map(
        (p) => `• ${cantidades[p.id]} × ${p.nombre}`,
      );
      const texto = [
        `Nuevo pedido de ${profile?.nombre || "Vendedora"} — Blanquería Mediterránea`,
        ...lineas,
        `Total: ${formatearPrecio(total)}`,
        nota.trim() ? `Nota: ${nota.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      setAvisoWhatsapp(
        `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(texto)}`,
      );
      setMensaje({ tipo: "ok", texto: "Pedido enviado correctamente." });
      setCantidades({});
      setNota("");
    } catch (err) {
      console.error(err);
      setMensaje({
        tipo: "error",
        texto: err.message || "No se pudo enviar el pedido.",
      });
    } finally {
      setEnviando(false);
    }
  }

  if (rol !== "ventas") return null;

  return (
    <div className="pedidos-page">
      <div className="app-layout">
        <AppHeader />

        <main className="page-content">
          <div className="pedidos-title-row">
            <div>
              <h1 className="page-title">Pedir mercadería</h1>
              <p className="page-subtitle">
                Elegí las cantidades y enviá el pedido al depósito.
              </p>
            </div>
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => navigate("/mis-pedidos")}
            >
              📋 Ver mi historial de ventas
            </button>
          </div>
          <div className="pedidos-grid">
            <section>
              <div className="pedidos-filtros">
                <div className="filtro-busqueda">
                  <label htmlFor="busqueda-producto">Buscar producto</label>
                  <div className="busqueda-input-wrap">
                    <input
                      id="busqueda-producto"
                      name="filtro-pedidos-q"
                      type="text"
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      placeholder="Escribí nombre, código o descripción..."
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {busqueda ? (
                      <button
                        type="button"
                        className="busqueda-limpiar"
                        onClick={() => setBusqueda("")}
                        aria-label="Limpiar búsqueda"
                      >
                        ✕
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="filtro-categoria">
                  <label htmlFor="categoria-filtro">
                    Filtrar por categoría
                  </label>
                  <select
                    id="categoria-filtro"
                    value={categoriaFiltro}
                    onChange={(e) => setCategoriaFiltro(e.target.value)}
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
              </div>

              {isLoading ? (
                <p className="muted">Cargando catálogo…</p>
              ) : productosFiltrados.length === 0 ? (
                <p className="muted">
                  No hay productos que coincidan con la búsqueda o categoría.
                </p>
              ) : (
                <>
                  <ul className="product-grid">
                    {productosPaginados.map((p) => {
                      const cant = cantidades[p.id] ?? 0;
                      const sinStock = p.stock <= 0;
                      return (
                        <li key={p.id} className="card product-card">
                          <ProductImage
                            path={p.imagen_url}
                            alt={p.nombre}
                            className="product-card-image"
                          />
                          <div className="product-card-body">
                            <div className="product-card-head">
                              <h3 className="product-name">{p.nombre}</h3>
                              <span className="product-price">
                                {formatearPrecio(Number(p.precio))}
                              </span>
                            </div>
                            {p.descripcion ? (
                              <p className="muted small">{p.descripcion}</p>
                            ) : null}
                            <p className="muted small">
                              Stock disponible: {p.stock}
                            </p>
                            <div className="qty-control">
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => cambiar(p.id, -1)}
                                disabled={cant <= 0}
                              >
                                −
                              </button>
                              <span className="qty-value">{cant}</span>
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => cambiar(p.id, 1)}
                                disabled={sinStock || cant >= p.stock}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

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
            </section>

            <aside className="card cart-card">
              <div className="cart-header">
                <h2 className="card-title">Tu pedido</h2>
                {seleccionados.length > 0 ? (
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={abrirModalEditar}
                  >
                    Editar
                  </button>
                ) : null}
              </div>

              {seleccionados.length === 0 ? (
                <p className="muted small">Todavía no elegiste productos.</p>
              ) : (
                <ul className="cart-list">
                  {seleccionados.map((p) => {
                    const cant = cantidades[p.id] ?? 0;
                    return (
                      <li key={p.id} className="cart-item">
                        <span>
                          {cant} × {p.nombre}
                        </span>
                        <span className="muted">
                          {formatearPrecio(Number(p.precio) * cant)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              <p className="cart-total">
                <span>Total</span>
                <span>{formatearPrecio(total)}</span>
              </p>

              <div className="form-field">
                <label htmlFor="nota">Nota (opcional)</label>
                <textarea
                  id="nota"
                  rows={2}
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder="Para el local del centro"
                />
              </div>

              {mensaje ? (
                <p className={`form-msg form-msg-${mensaje.tipo}`}>
                  {mensaje.texto}
                </p>
              ) : null}

              <div className="cart-actions">
                <button
                  className="btn-primary"
                  onClick={enviar}
                  disabled={enviando}
                >
                  {enviando ? "Enviando…" : "Enviar pedido"}
                </button>
                {seleccionados.length > 0 ? (
                  <button
                    className="btn-outline"
                    onClick={limpiarCarrito}
                    disabled={enviando}
                  >
                    Limpiar
                  </button>
                ) : null}
              </div>

              {avisoWhatsapp ? (
                <div className="whatsapp-box">
                  <p className="small">¡Pedido guardado! Avisá a Clarisa:</p>
                  <a
                    href={avisoWhatsapp}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary btn-sm whatsapp-btn"
                  >
                    Enviar aviso por WhatsApp
                  </a>
                </div>
              ) : null}
            </aside>
          </div>
        </main>
        <Footer />

        {/* Modal de edición del carrito */}
        {modalEditarAbierto ? (
          <div className="modal-overlay" onClick={cerrarModalEditar}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">Editar pedido</h2>
                <button
                  className="modal-close"
                  onClick={cerrarModalEditar}
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>

              <div className="modal-body">
                <ul className="modal-items-list">
                  {productos
                    .filter((p) => (cantidadesEdit[p.id] ?? 0) > 0)
                    .map((p) => {
                      const cant = cantidadesEdit[p.id] ?? 0;
                      const sinStock = p.stock <= 0;
                      return (
                        <li key={p.id} className="modal-item">
                          <span className="modal-item-nombre">{p.nombre}</span>
                          <div className="modal-item-cantidad">
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => cambiarEdit(p.id, -1)}
                              disabled={cant <= 0}
                            >
                              −
                            </button>
                            <span className="qty-value">{cant}</span>
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => cambiarEdit(p.id, 1)}
                              disabled={sinStock || cant >= p.stock}
                            >
                              +
                            </button>
                            <span className="muted small">
                              × {formatearPrecio(Number(p.precio))}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                </ul>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={cerrarModalEditar}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={guardarEdicion}
                >
                  Guardar cambios
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}