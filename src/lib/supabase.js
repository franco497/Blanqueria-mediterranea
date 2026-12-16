import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

console.log("URL COMPLETA:", supabaseUrl);
console.log("KEY PRIMEROS 30:", supabaseKey?.substring(0, 30));
console.log("KEY LARGO:", supabaseKey?.length);
console.log("URL:", supabaseUrl);
console.log("KEY:", supabaseKey ? "existe" : "falta");

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: window.localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

// TEMPORAL: exponer supabase en window para debug
window.__supabase = supabase;