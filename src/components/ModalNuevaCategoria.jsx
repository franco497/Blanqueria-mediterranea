import { useEffect, useRef, useState } from "react";
import { crearCategoria } from "../services/categoriasService";

export function ModalNuevaCategoria({ onClose, onCreada }) {
  const [nombre, setNombre] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function crear(e) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const cat = await crearCategoria(nombre);
      onCreada?.(cat);
    } catch (err) {
      setError(err.message || "No se pudo crear la categoría.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content modal-nueva-categoria"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">Nueva categoría</h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        <form className="modal-body" onSubmit={crear}>
          <div className="form-field">
            <label htmlFor="nueva-categoria-nombre">Nombre</label>
            <input
              id="nueva-categoria-nombre"
              ref={inputRef}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Sábanas"
              required
            />
          </div>

          {error ? <p className="form-msg form-msg-error">{error}</p> : null}

          <div className="modal-footer">
            <button
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={guardando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={guardando}
            >
              {guardando ? "Creando…" : "Crear categoría"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}