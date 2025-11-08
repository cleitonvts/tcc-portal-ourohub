import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

interface Params {
  params: { id: string };
}

export async function GET(req: Request, { params }: Params) {
  let id = (params.id || "").trim();
  if (!id) {
    try {
      const url = new URL(req.url);
      const parts = url.pathname.split("/").filter(Boolean);
      id = decodeURIComponent(parts[parts.length - 2] || "").trim();
    } catch {}
  }
  if (!id) return NextResponse.json({ error: "empty id" }, { status: 400 });
  const { data, error } = await supabaseAdmin
    .from("events")
    .select("*")
    .eq("bolsa_id", id)
    .order("event_date", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}
