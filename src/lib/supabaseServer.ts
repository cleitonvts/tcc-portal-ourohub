import { createClient } from "@supabase/supabase-js";

/**
 * Verifica o token de autenticação e retorna o usuário
 */
export async function getUserFromRequest(token: string | null) {
  if (!token) return null;

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // Importante: em ambiente server, passe o token explicitamente
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return null;
    return data.user;
  } catch {
    return null;
  }
}
