// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
  };
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No autorizado");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL"),
      Deno.env.get("SUPABASE_ANON_KEY"),
      { global: { headers: { Authorization: authHeader } } },
    );
    const {
      data: { user },
    } = await supabaseClient.auth.getUser();
    if (!user) throw new Error("No autenticado");

    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("rol")
      .eq("id", user.id)
      .single();
    if (profile?.rol !== "admin")
      throw new Error("Solo el admin puede editar vendedoras");

    const { id, nombre, email, telefono } = await req.json();
    if (!id || !nombre || !email) throw new Error("Faltan datos");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL"),
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    );

    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
      id,
      { email, email_confirm: true },
    );
    if (authError) throw authError;

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        nombre,
        email,
        telefono: telefono?.trim() || null,
      })
      .eq("id", id);
    if (profileError) throw profileError;

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});