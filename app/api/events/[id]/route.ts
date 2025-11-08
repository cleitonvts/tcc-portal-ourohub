import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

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
    .from("events")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  let eventId = (params.id || "").trim();
  if (!eventId) {
    try {
      const url = new URL(req.url);
      const parts = url.pathname.split("/").filter(Boolean);
      const idx = parts.indexOf("events");
      if (idx >= 0 && parts[idx + 1]) {
        eventId = decodeURIComponent(parts[idx + 1]);
      }
    } catch {}
  }
  if (!eventId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: eventRow, error: fetchErr } = await supabaseAdmin
    .from("events")
    .select("id, responsible_user_id")
    .eq("id", eventId)
    .single();

  if (fetchErr || !eventRow) {
    return NextResponse.json({ error: fetchErr?.message ?? "Evento não encontrado" }, { status: 404 });
  }

  const isAllowed = current.role === "admin" || eventRow.responsible_user_id === current.appUserId;
  if (!isAllowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { error: delErr } = await supabaseAdmin.from("events").delete().eq("id", eventId);
  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
