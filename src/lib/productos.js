import { supabase } from "./supabase";

const BUCKET = "productos";

export async function listarProductos() {
  const { data, error } = await supabase
    .from("productos")
    .select("*")
    .order("nombre", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function subirImagen(file) {
  const ext = file.name.split(".").pop();
  const nombre = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(nombre, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;
  return nombre; // guardamos solo el path, no la URL firmada
}

export async function borrarImagen(path) {
  if (!path) return;
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.error("No se pudo borrar la imagen:", error.message);
}

export async function urlFirmada(path) {
  if (!path) return null;
  // Si es una URL completa (legacy), devolverla tal cual
  if (path.startsWith("http")) return path;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 60 * 60); // 1 hora
  if (error) {
    console.error("Error firmando URL:", error.message);
    return null;
  }
  return data.signedUrl;
}

export function formatearPrecio(n) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n);
}