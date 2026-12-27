// src/lib/comisiones.js

export const TASA_BASE = 0.25;
export const TASA_ESCALONADA = 0.30;
export const UMBRAL_ESCALONADO = 1_000_000;

/**
 * Devuelve la tasa de comisión según el subtotal bruto del período.
 * Regla: 25% base; 30% si subtotal > $1.000.000.
 */
export function calcularTasa(subtotal) {
  return Number(subtotal) > UMBRAL_ESCALONADO ? TASA_ESCALONADA : TASA_BASE;
}

/**
 * Calcula la liquidación completa de un período.
 * @param {Object} params
 * @param {number} params.subtotal   - suma de precio * cantidad de los pedidos del período
 * @param {Array}  params.entregas   - lista de entregas del período (cada una con .monto)
 * @returns {Object} { tasa, gananciaVendedor, netoAdmin, totalEntregado, saldoPendiente }
 */
export function calcularLiquidacion({ subtotal = 0, entregas = [] }) {
  const tasa = calcularTasa(subtotal);
  const gananciaVendedor = subtotal * tasa;
  const netoAdmin = subtotal - gananciaVendedor;
  const totalEntregado = entregas.reduce(
    (acc, e) => acc + Number(e.monto || 0),
    0,
  );
  const saldoPendiente = netoAdmin - totalEntregado;
  return {
    tasa,
    gananciaVendedor,
    netoAdmin,
    totalEntregado,
    saldoPendiente,
  };
}

/**
 * Devuelve el rango [desde, hasta] (YYYY-MM-DD) del mes calendario
 * que contiene la fecha dada.
 * @param {string|Date} fecha - cualquier fecha dentro del mes
 * @returns {{desde: string, hasta: string}}
 */
export function rangoMesCalendario(fecha = new Date()) {
  const d = new Date(fecha);
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-11
  const desde = new Date(Date.UTC(year, month, 1))
    .toISOString()
    .slice(0, 10);
  const hasta = new Date(Date.UTC(year, month + 1, 0))
    .toISOString()
    .slice(0, 10);
  return { desde, hasta };
}

/**
 * Filtra items por un rango de fechas inclusivo.
 * @param {Array} items
 * @param {string} fechaCampo - nombre del campo de fecha (ej. 'created_at')
 * @param {{desde: string, hasta: string}} rango
 */
export function filtrarPorRango(items, fechaCampo, rango) {
  if (!rango) return items;
  return items.filter((it) => {
    const f = new Date(it[fechaCampo]).toISOString().slice(0, 10);
    return f >= rango.desde && f <= rango.hasta;
  });
}

/**
 * Formatea un monto en pesos argentinos (sin decimales).
 */
export function formatearMoneda(monto) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(monto || 0);
}