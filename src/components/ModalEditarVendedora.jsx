import { useState } from "react";
import { supabase } from "../lib/supabase";

export function ModalEditarVendedora({ vendedora, onClose, onGuardado }) {
  const [nombre, setNombre] = useState(vendedora.nombre || "");
  const [email, setEmail] = useState(vendedora.email || "");
  const [telefono, setTelefono] = useState(vendedora.telefono || "");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  async function guardar(e) {
    e.preventDefault();
    if (!nombre.trim() || !email.trim()) {
      setMensaje({ tipo: "error", texto: "Completá nombre y email." });
      return;
    }
    setGuardando(true);
    setMensaje(null);
    try {
      const { data, error } = await supabase.functions.invoke(
        "actualizar-vendedora",
        {
          body: {
            id: vendedora.id,
            nombre: nombre.trim(),
            email: email.trim(),
            telefono: telefono.trim() || null,
          },
        },
      );
      if (error) throw error;
      setMensaje({ tipo: "ok", texto: "Vendedor/a actualizado correctamente." });
      setTimeout(() => {
        onGuardado();
        onClose();
      }, 800);
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Editar equipo</h2>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <form className="modal-body" onSubmit={guardar}>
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
            <label>Teléfono (opcional)</label>
            <input
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="3465 50-6227"
              autoComplete="tel"
            />
          </div>
          {mensaje && (
            <p className={`form-msg form-msg-${mensaje.tipo}`}>{mensaje.texto}</p>
          )}
          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={guardando}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}