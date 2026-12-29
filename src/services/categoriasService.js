// src/services/categoriasService.js
import { supabase } from "../lib/supabase";

export async function listarCategoriasActivas() {
  const { data, error } = await supabase
    .from("categorias")
    .select("id, nombre")
    .eq("activo", true)
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function crearCategoria(nombre) {
  const limpio = nombre.trim();
  if (!limpio) throw new Error("Poné un nombre a la categoría.");
  const { data, error } = await supabase
    .from("categorias")
    .insert({ nombre: limpio })
    .select("id, nombre")
    .single();
  if (error) {
    if (error.code === "23505") {
      throw new Error("Ya existe una categoría con ese nombre.");
    }
    throw error;
  }
  return data;
}