export function agruparPorCategoria(productos) {
  const grupos = new Map();
  for (const p of productos) {
    const cat = p.categoria?.trim() || "Sin categoría";
    if (!grupos.has(cat)) grupos.set(cat, []);
    grupos.get(cat).push(p);
  }
  // Ordenar categorías alfabéticamente, "Sin categoría" al final
  return new Map(
    [...grupos.entries()].sort(([a], [b]) => {
      if (a === "Sin categoría") return 1;
      if (b === "Sin categoría") return -1;
      return a.localeCompare(b);
    })
  );
}