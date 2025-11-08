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
      id = decodeURIComponent(parts[parts.length - 1] || "").trim();
    } catch {}
  }
  if (!id) return NextResponse.json({ error: "empty id" }, { status: 400 });
  const { data, error } = await supabaseAdmin
    .from("bolsas")
    .select("*")
    .eq("id", id)
    .limit(1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const row = Array.isArray(data) ? data[0] : null;
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ data: row });
}
