import { useEffect, useMemo, useState } from "react";

export function usePagination(items, perPage = 5) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / perPage));

  // Si los items cambian (por filtro o recarga) y la página actual queda fuera de rango, volver a 1
  useEffect(() => {
    setCurrentPage(1);
  }, [items.length]);

  const currentItems = useMemo(() => {
    const indexOfLast = currentPage * perPage;
    const indexOfFirst = indexOfLast - perPage;
    return items.slice(indexOfFirst, indexOfLast);
  }, [items, currentPage, perPage]);

  function goToPage(page) {
    const next = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(next);
    // scroll al inicio de la lista
    const el = document.querySelector(".pedidos-grid section, .mercaderia-grid section");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return {
    currentPage,
    totalPages,
    currentItems,
    goToPage,
    nextPage: () => goToPage(currentPage + 1),
    prevPage: () => goToPage(currentPage - 1),
  };
}