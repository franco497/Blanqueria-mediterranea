import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRol } from "../hooks/useRol";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../lib/supabase";
import { listarProductos, formatearPrecio } from "../lib/productos";
import { ProductImage } from "../components/ProductImage";
import { Footer } from "../components/Footer";
import { usePagination } from "../hooks/usePagination";

const WHATSAPP_NUMERO = "5493465506227"; // ajustá si cambia
const PRODUCTOS_POR_PAGINA = 6; // 2 columnas x 3 filas

export function Pedidos() {
  const rol = useRol("ventas");
  const { signOut, profile } = useAuth();
  const navigate = useNavigate();

  const [productos, setProductos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cantidades, setCantidades] = useState({});
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [avisoWhatsapp, setAvisoWhatsapp] = useState(null);
  const [categoriaFiltro, setCategoriaFiltro] = useState("todas");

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
  }, [rol]);

  const categorias = useMemo(() => {
    const set = new Set(productos.map((p) => p.categoria || "Sin categoría"));
    return [...set].sort();
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    if (categoriaFiltro === "todas") return productos;
    return productos.filter(
      (p) => (p.categoria || "Sin categoría") === categoriaFiltro,
    );
  }, [productos, categoriaFiltro]);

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

      const { data: pedidoId, error } = await supabase.rpc("crear_pedido", {
        _nota: nota.trim(),
        _items: items,
      });
      if (error) throw error;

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

      const actualizados = await listarProductos();
      setProductos(actualizados);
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
    <div className="app-layout">
      <header className="app-header">
        <div>
          <p className="brand-small">Blanquería</p>
          <h2 className="brand-title">Mediterránea</h2>
        </div>
        <div className="header-actions">
          <span className="muted small">
            Hola, {profile?.nombre || "Vendedora"}
          </span>
          <button
            className="btn-outline btn-sm"
            onClick={async () => {
              await signOut();
              navigate("/", { replace: true });
            }}
          >
            Salir
          </button>
        </div>
      </header>

      <main className="page-content">
        <h1 className="page-title">Pedir mercadería</h1>
        <p className="page-subtitle">
          Elegí las cantidades y enviá el pedido al depósito.
        </p>

        <div className="pedidos-grid">
          <section>
            <div className="filtro-categoria">
              <label htmlFor="categoria-filtro">Filtrar por categoría</label>
              <select
                id="categoria-filtro"
                value={categoriaFiltro}
                onChange={(e) => setCategoriaFiltro(e.target.value)}
              >
                <option value="todas">Todas las categorías</option>
                {categorias.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {isLoading ? (
              <p className="muted">Cargando catálogo…</p>
            ) : productosFiltrados.length === 0 ? (
              <p className="muted">No hay productos en esta categoría.</p>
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
            <h2 className="card-title">Tu pedido</h2>

            {seleccionados.length === 0 ? (
              <p className="muted small">Todavía no elegiste productos.</p>
            ) : (
              <ul className="cart-list">
                {seleccionados.map((p) => {
                  const cant = cantidades[p.id] ?? 0;
                  const sinStock = p.stock <= 0;
                  return (
                    <li key={p.id} className="cart-item">
                      <div className="cart-item-info">
                        <span className="cart-item-nombre">{p.nombre}</span>
                        <span className="muted small">
                          {formatearPrecio(Number(p.precio))} c/u
                        </span>
                      </div>
                      <div className="cart-item-controls">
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
                      <span className="cart-item-subtotal">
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
                disabled={enviando || seleccionados.length === 0}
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
    </div>
  );
}
