import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { AuthContext } from "./AuthContext";

export function AuthContextProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  async function fetchProfile(userId) {
    console.log("Fetching profile para:", userId);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, rol, nombre")
      .eq("id", userId)
      .single();
    console.log("PROFILE DATA:", data, "ERROR:", error);
    setProfile(data);
    setLoading(false);
  }

  useEffect(() => {
    // 1. Leer sesión inicial
    supabase.auth.getSession().then(({ data }) => {
      console.log("GETSESSION:", data.session);
      setSession(data.session);
      if (data.session) {
        fetchProfile(data.session.user.id);
      } else {
        setLoading(false);
      }
    });

    // 2. Escuchar cambios
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        console.log("AUTHCHANGE:", newSession);
        setSession(newSession);
        if (newSession) {
          fetchProfile(newSession.user.id);
        } else {
          setProfile(null);
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  async function signIn(email, password) {
    console.log("Intentando login con:", email);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    console.log("LOGIN RESULT:", data, "ERROR:", error);
    if (error) throw error;
    return data;
  }

  async function signOut() {
    return supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider value={{ session, profile, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}