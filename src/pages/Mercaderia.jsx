import { useRef, useState, useEffect, useMemo } from "react";
import { useRol } from "../hooks/useRol";
import { supabase } from "../lib/supabase";
import {
  listarProductos,
  subirImagen,
  borrarImagen,
  formatearPrecio,
} from "../lib/productos";
import { agruparPorCategoria } from "../lib/categorias";
import { ProductImage } from "../components/ProductImage";
import { BackButton } from "../components/BackButton";
import { Footer } from "../components/Footer";
import { usePagination } from "../hooks/usePagination";

const vacio = {
  id: null,
  nombre: "",
  descripcion: "",
  categoria: "",
  codigo: "",
  stock: "0",
  precio: "0",
  imagen_url: null,
};

const PRODUCTOS_POR_PAGINA = 6;

export function Mercaderia() {
  const rol = useRol("admin");
  const [productos, setProductos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [form, setForm] = useState(vacio);
  const [archivo, setArchivo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [categoriaFiltro, setCategoriaFiltro] = useState("todas");
  const [busqueda, setBusqueda] = useState("");
  const formRef = useRef(null);

  async function cargar() {
    setIsLoading(true);
    setIsError(false);
    try {
      const data = await listarProductos();
      setProductos(data);
    } catch (e) {
      console.error(e);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (rol === "admin") cargar();
  }, [rol]);

  const categorias = useMemo(() => {
    const set = new Set(productos.map((p) => p.categoria || "Sin categoría"));
    return [...set].sort();
  }, [productos]);

  const grupos = agruparPorCategoria(productos);

  const productosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return productos.filter((p) => {
      const matchCategoria =
        categoriaFiltro === "todas" ||
        (p.categoria || "Sin categoría") === categoriaFiltro;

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

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) {
      setMensaje({ tipo: "error", texto: "Poné un nombre al producto." });
      return;
    }
    setGuardando(true);
    setMensaje(null);
    try {
      let imagen = form.imagen_url;
      if (archivo) {
        imagen = await subirImagen(archivo);
      }
      const fila = {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim(),
        categoria: form.categoria.trim() || "Sin categoría",
        codigo: form.codigo.trim() || null,
        stock: Number(form.stock) || 0,
        precio: Number(form.precio) || 0,
        imagen_url: imagen,
      };
      if (form.id) {
        const { error } = await supabase
          .from("productos")
          .update({ ...fila, updated_at: new Date().toISOString() })
          .eq("id", form.id);
        if (error) throw error;
        setMensaje({ tipo: "ok", texto: "Producto actualizado." });
      } else {
        const { error } = await supabase.from("productos").insert(fila);
        if (error) throw error;
        setMensaje({ tipo: "ok", texto: "Producto agregado." });
      }
      setForm(vacio);
      setArchivo(null);
      await cargar();
    } catch (err) {
      console.error(err);
      setMensaje({
        tipo: "error",
        texto: err.message || "No se pudo guardar.",
      });
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(p) {
    if (!confirm(`¿Borrar "${p.nombre}"?`)) return;
    try {
      const { error } = await supabase
        .from("productos")
        .delete()
        .eq("id", p.id);
      if (error) throw error;
      await borrarImagen(p.imagen_url);
      setMensaje({ tipo: "ok", texto: "Producto eliminado." });
      if (form.id === p.id) setForm(vacio);
      await cargar();
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    }
  }

  function editar(p) {
    setForm({
      id: p.id,
      nombre: p.nombre,
      descripcion: p.descripcion ?? "",
      categoria: p.categoria ?? "",
      codigo: p.codigo ?? "",
      stock: String(p.stock),
      precio: String(p.precio),
      imagen_url: p.imagen_url,
    });
    setArchivo(null);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      formRef.current?.querySelector("#nombre")?.focus({ preventScroll: true });
    });
  }

  if (rol !== "admin") return null;

  return (
    <div className="mercaderia-page">
      <div className="app-layout">
        <header className="app-header">
          <div>
            <p className="brand-small">Blanquería</p>
            <h2 className="brand-title">Mediterránea</h2>
          </div>
        </header>
        <main className="page-content">
          <BackButton label="Volver" to="/panel" />
          <h1 className="page-title">Mercadería</h1>
          <p className="page-subtitle">
            Cargá productos nuevos o editá los que ya están en el listado.
          </p>

          <div className="mercaderia-grid">
            <section ref={formRef} className="card form-card">
              <h2 className="card-title">
                {form.id ? "Editar producto" : "Nuevo producto"}
              </h2>
              <br />
              <form className="stack" onSubmit={guardar}>
                <div className="form-field">
                  <label htmlFor="nombre">Nombre</label>
                  <input
                    id="nombre"
                    value={form.nombre}
                    onChange={(e) =>
                      setForm({ ...form, nombre: e.target.value })
                    }
                    placeholder="Juego de sábanas 2 plazas"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="categoria">Categoría</label>
                  <input
                    id="categoria"
                    list="categorias-mercaderia"
                    value={form.categoria}
                    onChange={(e) =>
                      setForm({ ...form, categoria: e.target.value })
                    }
                    placeholder="Sábanas"
                  />
                  <datalist id="categorias-mercaderia">
                    {[...grupos.keys()].map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div className="form-field">
                  <label htmlFor="codigo">Código (opcional)</label>
                  <input
                    id="codigo"
                    value={form.codigo}
                    onChange={(e) =>
                      setForm({ ...form, codigo: e.target.value })
                    }
                    placeholder="B-00007"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="descripcion">Descripción</label>
                  <textarea
                    id="descripcion"
                    rows={3}
                    value={form.descripcion}
                    onChange={(e) =>
                      setForm({ ...form, descripcion: e.target.value })
                    }
                    placeholder="Algodón 180 hilos, color natural"
                  />
                </div>

                <div className="form-row">
                  <div className="form-field">
                    <label htmlFor="stock">Stock</label>
                    <input
                      id="stock"
                      type="number"
                      min="0"
                      value={form.stock}
                      onChange={(e) =>
                        setForm({ ...form, stock: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="precio">Precio</label>
                    <input
                      id="precio"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.precio}
                      onChange={(e) =>
                        setForm({ ...form, precio: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="imagen">Imagen</label>
                  <div className="file-input-wrapper">
                    <input
                      id="imagen"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                      className="file-input"
                    />
                    <label htmlFor="imagen" className="file-input-label">
                      {archivo ? archivo.name : "Seleccionar imagen"}
                    </label>
                    {archivo ? (
                      <button
                        type="button"
                        className="file-input-clear"
                        onClick={() => {
                          setArchivo(null);
                          document.getElementById("imagen").value = "";
                        }}
                        aria-label="Quitar imagen"
                      >
                        ✕
                      </button>
                    ) : null}
                  </div>
                  {form.imagen_url && !archivo ? (
                    <ProductImage
                      path={form.imagen_url}
                      alt={form.nombre}
                      className="image-preview"
                    />
                  ) : null}
                </div>

                {mensaje ? (
                  <p className={`form-msg form-msg-${mensaje.tipo}`}>
                    {mensaje.texto}
                  </p>
                ) : null}

                <div className="form-actions">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={guardando}
                  >
                    {guardando
                      ? "Guardando…"
                      : form.id
                        ? "Guardar cambios"
                        : "Agregar producto"}
                  </button>
                  {form.id ? (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => {
                        setForm(vacio);
                        setArchivo(null);
                      }}
                    >
                      Cancelar
                    </button>
                  ) : null}
                </div>
              </form>
            </section>

            <section>
              {isLoading ? (
                <p className="muted">Cargando mercadería…</p>
              ) : isError ? (
                <p className="form-msg form-msg-error">
                  No se pudo cargar la mercadería. Volvé a intentar.
                </p>
              ) : productos.length === 0 ? (
                <p className="muted">Todavía no hay productos cargados.</p>
              ) : (
                <div className="stack">
                  <div className="mercaderia-filtros">
                    <div className="filtro-busqueda">
                      <label htmlFor="busqueda-producto">Buscar producto</label>
                      <div className="busqueda-input-wrap">
                        <input
                          id="busqueda-producto"
                          name="filtro-mercaderia-q"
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
                      >
                        <option value="todas">Todas las categorías</option>
                        {categorias.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <h2 className="section-title">
                    Productos{" "}
                    <span className="muted">
                      ({productosFiltrados.length} en total)
                    </span>
                  </h2>

                  {productosFiltrados.length === 0 ? (
                    <p className="muted">
                      No hay productos que coincidan con la búsqueda o categoría.
                    </p>
                  ) : (
                    <>
                      <ul className="product-grid">
                        {productosPaginados.map((p) => (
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
                              {p.categoria ? (
                                <p className="muted small">
                                  Categoría: {p.categoria}
                                </p>
                              ) : null}
                              {p.codigo ? (
                                <p className="muted small">
                                  Código: {p.codigo}
                                </p>
                              ) : null}
                              {p.descripcion ? (
                                <p className="muted small">{p.descripcion}</p>
                              ) : null}
                              <p className="muted small">Stock: {p.stock}</p>
                              <div className="product-card-actions">
                                <button
                                  className="btn-secondary btn-sm"
                                  onClick={() => editar(p)}
                                >
                                  Modificar
                                </button>
                                <button
                                  className="btn-danger btn-sm"
                                  onClick={() => eliminar(p)}
                                >
                                  Borrar
                                </button>
                              </div>
                            </div>
                          </li>
                        ))}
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
                </div>
              )}
            </section>
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}