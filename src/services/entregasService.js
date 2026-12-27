// src/services/entregasService.js
import { supabase } from "../lib/supabase";

/**
 * Lista las entregas de una vendedora en un rango de fechas (inclusivo).
 * @param {string} vendedora - nombre exacto de la vendedora
 * @param {{desde: string, hasta: string}} rango - fechas YYYY-MM-DD
 */
export async function listarEntregas(vendedora, rango) {
  let query = supabase
    .from("entregas_vendedora")
    .select("id, vendedora, fecha_entrega, metodo, monto, nota, created_at")
    .eq("vendedora", vendedora)
    .order("fecha_entrega", { ascending: false });

  if (rango) {
    query = query.gte("fecha_entrega", rango.desde).lte("fecha_entrega", rango.hasta);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

/**
 * Lista todas las entregas de un rango (sin filtrar por vendedora).
 * Útil para el admin si quiere ver todo el período.
 */
export async function listarTodasEntregas(rango) {
  let query = supabase
    .from("entregas_vendedora")
    .select("id, vendedora, fecha_entrega, metodo, monto, nota, created_at")
    .order("fecha_entrega", { ascending: false });

  if (rango) {
    query = query.gte("fecha_entrega", rango.desde).lte("fecha_entrega", rango.hasta);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

/**
 * Crea una entrega.
 * @param {Object} payload
 * @param {string} payload.vendedora
 * @param {string} [payload.vendedora_id]
 * @param {string} payload.fecha_entrega - YYYY-MM-DD
 * @param {'transferencia'|'efectivo'} payload.metodo
 * @param {number} payload.monto
 * @param {string} [payload.nota]
 */
export async function crearEntrega(payload) {
  const { data, error } = await supabase
    .from("entregas_vendedora")
    .insert({
      vendedora: payload.vendedora,
      vendedora_id: payload.vendedora_id ?? null,
      fecha_entrega: payload.fecha_entrega,
      metodo: payload.metodo,
      monto: Number(payload.monto),
      nota: payload.nota?.trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/**
 * Actualiza una entrega existente.
 */
export async function editarEntrega(id, payload) {
  const { data, error } = await supabase
    .from("entregas_vendedora")
    .update({
      fecha_entrega: payload.fecha_entrega,
      metodo: payload.metodo,
      monto: Number(payload.monto),
      nota: payload.nota?.trim() || null,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

/**
 * Borra una entrega.
 */
export async function borrarEntrega(id) {
  const { error } = await supabase
    .from("entregas_vendedora")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

/**
 * Busca el UUID de un profile por nombre (para poblar vendedora_id).
 * Devuelve null si no lo encuentra.
 */
export async function buscarVendedoraIdPorNombre(nombre) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("nombre", nombre)
    .maybeSingle();
  if (error) return null;
  return data?.id ?? null;
}