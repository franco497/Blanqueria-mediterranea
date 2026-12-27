import { useEffect, useState } from "react";
import {
  crearEntrega,
  editarEntrega,
  buscarVendedoraIdPorNombre,
} from "../services/entregasService";

/**
 * Modal para registrar o editar una entrega.
 * Props:
 *  - vendedora: nombre de la vendedora (obligatorio)
 *  - entrega: objeto entrega a editar (opcional; si viene, es edición)
 *  - onClose: callback al cerrar
 *  - onGuardado: callback al guardar (recibe la entrega creada/editada)
 */
export function ModalRegistrarEntrega({ vendedora, entrega, onClose, onGuardado }) {
  const esEdicion = Boolean(entrega?.id);

  const [fecha, setFecha] = useState(
    entrega?.fecha_entrega ?? new Date().toISOString().slice(0, 10),
  );
  const [metodo, setMetodo] = useState(entrega?.metodo ?? "transferencia");
  const [monto, setMonto] = useState(entrega ? String(entrega.monto) : "");
  const [nota, setNota] = useState(entrega?.nota ?? "");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setError(null);
  }, [fecha, metodo, monto, nota]);

  async function guardar(e) {
    e.preventDefault();
    const montoNum = Number(monto);
    if (!montoNum || montoNum <= 0) {
      setError("El monto debe ser un número mayor a 0.");
      return;
    }
    if (!fecha) {
      setError("Elegí una fecha.");
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      if (esEdicion) {
        const updated = await editarEntrega(entrega.id, {
          fecha_entrega: fecha,
          metodo,
          monto: montoNum,
          nota,
        });
        onGuardado?.(updated);
      } else {
        const vendedoraId = await buscarVendedoraIdPorNombre(vendedora);
        const created = await crearEntrega({
          vendedora,
          vendedora_id: vendedoraId,
          fecha_entrega: fecha,
          metodo,
          monto: montoNum,
          nota,
        });
        onGuardado?.(created);
      }
      onClose?.();
    } catch (err) {
      console.error(err);
      setError(err.message || "No se pudo guardar la entrega.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-entrega" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {esEdicion ? "Editar entrega" : "Registrar entrega"}
          </h2>
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Cerrar"
            type="button"
          >
            ✕
          </button>
        </div>

        <form className="modal-body" onSubmit={guardar}>
          <div className="form-field">
            <label>Vendedora</label>
            <input value={vendedora} disabled className="modal-readonly" />
          </div>

          <div className="form-field">
            <label htmlFor="entrega-fecha">Fecha</label>
            <input
              id="entrega-fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="entrega-metodo">Método</label>
            <select
              id="entrega-metodo"
              value={metodo}
              onChange={(e) => setMetodo(e.target.value)}
            >
              <option value="transferencia">Transferencia</option>
              <option value="efectivo">Efectivo</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="entrega-monto">Monto</label>
            <input
              id="entrega-monto"
              type="number"
              min="0"
              step="0.01"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="50000"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="entrega-nota">Nota (opcional)</label>
            <textarea
              id="entrega-nota"
              rows={2}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej. transferencia Banco Nación"
            />
          </div>

          {error ? (
            <p className="form-msg form-msg-error">{error}</p>
          ) : null}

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
              {guardando
                ? "Guardando…"
                : esEdicion
                  ? "Guardar cambios"
                  : "Registrar entrega"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}