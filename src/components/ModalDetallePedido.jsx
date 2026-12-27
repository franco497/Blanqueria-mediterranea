import { formatearMoneda } from "../lib/comisiones";

/**
 * Modal de solo lectura con el desglose de ítems de un pedido.
 * Props:
 *  - pedido: objeto con { vendedora, created_at, estado, nota, pedido_items }
 *  - onClose: callback al cerrar
 */
export function ModalDetallePedido({ pedido, onClose }) {
  if (!pedido) return null;

  const total = pedido.pedido_items.reduce(
    (acc, i) => acc + Number(i.precio) * i.cantidad,
    0,
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content modal-detalle-pedido"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">Detalle del pedido</h2>
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Cerrar"
            type="button"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-field">
            <strong>Equipo:</strong> {pedido.vendedora}
          </p>
          <p className="modal-field">
            <strong>Fecha:</strong>{" "}
            {new Date(pedido.created_at).toLocaleString("es-AR")}
          </p>
          <p className="modal-field">
            <strong>Estado:</strong> {pedido.estado}
          </p>
          {pedido.nota ? (
            <p className="modal-field">
              <strong>Nota:</strong> {pedido.nota}
            </p>
          ) : null}

          <div className="modal-items">
            <label>Productos</label>
            <table className="detalle-items-tabla">
              <thead>
                <tr>
                  <th>Cant.</th>
                  <th>Producto</th>
                  <th>P. unit.</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {pedido.pedido_items.map((item) => {
                  const subtotal = Number(item.precio) * item.cantidad;
                  return (
                    <tr key={item.id}>
                      <td>{item.cantidad}</td>
                      <td>{item.nombre}</td>
                      <td>{formatearMoneda(Number(item.precio))}</td>
                      <td>{formatearMoneda(subtotal)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} style={{ textAlign: "right", fontWeight: 600 }}>
                    Total
                  </td>
                  <td style={{ fontWeight: 700 }}>
                    {formatearMoneda(total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-outline" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}