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
      throw new Error("Solo el admin puede crear vendedoras");

    const { nombre, email, password, telefono } = await req.json();
    if (!nombre || !email || !password) throw new Error("Faltan datos");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL"),
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    );
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        nombre,
        rol: "ventas",
        telefono: telefono?.trim() || null,
      },
    });

    if (error) {
      // Email duplicado
      const msg = (error.message || "").toLowerCase();
      if (
        msg.includes("already been registered") ||
        msg.includes("already exists") ||
        msg.includes("duplicate")
      ) {
        return new Response(
          JSON.stringify({
            code: "EMAIL_DUPLICADO",
            error:
              "Ese email ya pertenece a otro usuario. Probá con uno distinto.",
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 409,
          },
        );
      }
      throw error;
    }

    return new Response(JSON.stringify({ user: data.user }), {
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