export function ModalDetallesVendedora({ vendedora, onClose }) {
  if (!vendedora) return null;

  const fechaCreacion = vendedora.created_at
    ? new Date(vendedora.created_at).toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Detalles del equipo</h2>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <p className="modal-field">
            <strong>Nombre:</strong> {vendedora.nombre || "—"}
          </p>
          <p className="modal-field">
            <strong>Email:</strong> {vendedora.email || "—"}
          </p>
          <p className="modal-field">
            <strong>Teléfono:</strong> {vendedora.telefono || "—"}
          </p>
          <p className="modal-field">
            <strong>Fecha de creación:</strong> {fechaCreacion}
          </p>
          <p className="modal-field">
            <strong>ID:</strong>{" "}
            <code className="modal-id">{vendedora.id}</code>
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn-outline" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}