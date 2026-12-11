import { useRef, useState, useEffect } from "react";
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

export function Mercaderia() {
  const rol = useRol("admin");
  const [productos, setProductos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [form, setForm] = useState(vacio);
  const [archivo, setArchivo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null); // {tipo, texto}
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

  const grupos = agruparPorCategoria(productos);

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
    <div className="app-layout">
      <header className="app-header">
        <div>
          <p className="brand-small">Blanquería</p>
          <h2 className="brand-title">Mediterránea</h2>
        </div>
      </header>
      <main className="page-content">
        <BackButton label="Volver al panel" to="/panel" />
        <h1 className="page-title">Mercadería</h1>
        <p className="page-subtitle">
          Cargá productos nuevos o editá los que ya están en el listado.
        </p>

        <div className="mercaderia-grid">
          <section ref={formRef} className="card form-card">
            <h2 className="card-title">
              {form.id ? "Editar producto" : "Nuevo producto"}
            </h2>
            <form className="stack" onSubmit={guardar}>
              <div className="form-field">
                <label htmlFor="nombre">Nombre</label>
                <input
                  id="nombre"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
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
                  onChange={(e) => setForm({ ...form, codigo: e.target.value })}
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
                <input
                  id="imagen"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                />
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
                <h2 className="section-title">
                  Categorías{" "}
                  <span className="muted">({productos.length} productos)</span>
                </h2>
                {[...grupos.entries()].map(([categoria, articulos]) => (
                  <details key={categoria} className="category-group" open>
                    <summary className="category-summary">
                      {categoria}{" "}
                      <span className="muted">({articulos.length})</span>
                    </summary>
                    <ul className="product-grid">
                      {articulos.map((p) => (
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
                            {p.codigo ? (
                              <p className="muted small">Código: {p.codigo}</p>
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
                  </details>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
