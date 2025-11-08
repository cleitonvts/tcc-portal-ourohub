import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  const urlSet = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonSet = !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceSet = !!process.env.SUPABASE_SERVICE_ROLE_KEY;

  let dbOk = false;
  let dbError: string | null = null;
  let count: number | null = null;

  try {
    const { count: c, error } = await supabaseAdmin
      .from("bolsas")
      .select("id", { count: "exact", head: true });
    if (error) throw error;
    dbOk = true;
    count = c ?? 0;
  } catch (e: any) {
    dbOk = false;
    dbError = e?.message ?? String(e);
  }

  return NextResponse.json({
    env: { urlSet, anonSet, serviceSet },
    db: { ok: dbOk, error: dbError, bolsasCount: count },
  });
}

