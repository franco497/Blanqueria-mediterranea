// src/services/historialVentasService.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const limpiarTexto = (texto) => {
  if (!texto) return "";
  let limpio = texto.toString();
  limpio = limpio.replace(/^[\uFEFF\uFFFE\u200B\u2060\uFEFF]+/, "");
  limpio = limpio.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
  limpio = limpio.replace(
    /^[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ\s,.!¡?¿-]+/,
    "",
  );
  return limpio.trim();
};

const formatearMoneda = (monto) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(monto || 0);

const formatearFechaHora24h = (fecha) =>
  new Intl.DateTimeFormat("es-AR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(fecha));

const textoParaPDF = (texto) => {
  if (!texto) return "";
  return limpiarTexto(texto).replace(/\s+/g, " ").trim();
};

const calcularTotal = (pedido) =>
  pedido.pedido_items.reduce(
    (acc, i) => acc + Number(i.precio) * i.cantidad,
    0,
  );

const formatearProductos = (pedido) =>
  pedido.pedido_items
    .map((i) => `${i.cantidad} × ${i.nombre}`)
    .join(", ");

const ESTADO_LABEL = {
  pendiente: "Pendiente",
  preparado: "Preparado",
  entregado: "Entregado",
};

/**
 * @param {Array} pedidos  - lista de pedidos con pedido_items
 * @param {Object} meta    - { vendedora, totalPedidos, totalMonto }
 */
export const generarPDFHistorialVentas = (pedidos, meta = {}) => {
  if (!pedidos || pedidos.length === 0) return;

  const { vendedora = "Vendedora", totalPedidos, totalMonto } = meta;

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginLeft = 15;
  const marginRight = 15;
  const tableWidth = pageWidth - marginLeft - marginRight;

  const generado = formatearFechaHora24h(new Date());

  // HEADER
  doc.setFontSize(20);
  doc.setTextColor(63, 102, 97);
  doc.text("Blanquería Mediterránea", pageWidth / 2, 18, { align: "center" });

  doc.setFontSize(14);
  doc.setTextColor(50);
  doc.text("Historial de ventas", pageWidth / 2, 27, {
    align: "center",
  });

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Vendedora: ${textoParaPDF(vendedora)}`, pageWidth / 2, 35, {
    align: "center",
  });
  doc.text(`Generado: ${generado}`, pageWidth / 2, 40, { align: "center" });

  doc.setDrawColor(63, 102, 97);
  doc.setLineWidth(0.5);
  doc.line(marginLeft, 45, pageWidth - marginRight, 45);

  // RESUMEN
  const totalCalculado =
    typeof totalMonto === "number"
      ? totalMonto
      : pedidos.reduce((acc, p) => acc + calcularTotal(p), 0);
  const cantidadCalculada =
    typeof totalPedidos === "number" ? totalPedidos : pedidos.length;

  autoTable(doc, {
    startY: 51,
    head: [["RESUMEN", ""]],
    body: [
      ["Cantidad de pedidos", String(cantidadCalculada)],
      ["Total facturado", formatearMoneda(totalCalculado)],
      [
        "Ticket promedio",
        formatearMoneda(
          cantidadCalculada > 0 ? totalCalculado / cantidadCalculada : 0,
        ),
      ],
    ],
    theme: "grid",
    styles: { fontSize: 10, cellPadding: 4 },
    headStyles: {
      fillColor: [63, 102, 97],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 90 } },
    margin: { left: marginLeft, right: marginRight },
    tableWidth: tableWidth,
  });

  // DETALLE DE PEDIDOS
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [["Fecha", "Productos", "Total", "Estado", "Nota"]],
    body: pedidos.map((p) => [
      formatearFechaHora24h(p.created_at),
      textoParaPDF(formatearProductos(p)),
      formatearMoneda(calcularTotal(p)),
      ESTADO_LABEL[p.estado] || p.estado,
      textoParaPDF(p.nota) || "—",
    ]),
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 3, valign: "top" },
    headStyles: {
      fillColor: [63, 102, 97],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 60 },
      2: { cellWidth: 22, halign: "right" },
      3: { cellWidth: 20, halign: "center" },
      4: { cellWidth: "auto" },
    },
    margin: { left: marginLeft, right: marginRight },
    tableWidth: tableWidth,
    showHead: "everyPage",
  });

  // PIE con paginación
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
      `Blanquería Mediterránea - Historial de ventas`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 12,
      { align: "center" },
    );
    doc.text(
      `Página ${i} de ${pageCount}`,
      pageWidth - marginRight,
      doc.internal.pageSize.getHeight() - 12,
      { align: "right" },
    );
  }

  // Nombre de archivo
  const nombreLimpio = textoParaPDF(vendedora).replace(/\s+/g, "_");
  const fechaHoy = new Date().toISOString().slice(0, 10);
  doc.save(`Historial_Ventas_${nombreLimpio}_${fechaHoy}.pdf`);
};