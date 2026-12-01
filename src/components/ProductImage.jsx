import { useEffect, useState } from "react";
import { urlFirmada } from "../lib/productos";

export function ProductImage({ path, alt, className }) {
  const [src, setSrc] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let activo = true;
    setLoading(true);
    urlFirmada(path).then((u) => {
      if (activo) {
        setSrc(u);
        setLoading(false);
      }
    });
    return () => {
      activo = false;
    };
  }, [path]);

  if (loading) {
    return <div className={`product-image product-image-empty ${className ?? ""}`}>…</div>;
  }

  if (!src) {
    return <div className={`product-image product-image-empty ${className ?? ""}`}>Sin foto</div>;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`product-image ${className ?? ""}`}
    />
  );
}