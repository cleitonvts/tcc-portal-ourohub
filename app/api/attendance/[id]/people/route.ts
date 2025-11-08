import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

function extractId(req: NextRequest, paramsId?: string): string | null {
  let id = (paramsId || "").trim();
  if (id) return id;
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const idx = parts.indexOf("attendance");
    if (idx >= 0 && parts[idx + 1]) {
      id = decodeURIComponent(parts[idx + 1]);
    }
  } catch {}
  return id || null;
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const listId = extractId(req, params?.id);
  if (!listId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const { name } = await req.json();
  const trimmed = (name ?? "").trim();
  if (!trimmed) return NextResponse.json({ error: "Nome inválido" }, { status: 400 });

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: listRow, error } = await supabaseAdmin
    .from("attendance_lists")
    .select("id, event_id, created_by, total_people")
    .eq("id", listId)
    .single();
  if (error || !listRow) return NextResponse.json({ error: "Lista não encontrada" }, { status: 404 });

  let allowed = current.role === "admin" || listRow.created_by === current.appUserId;
  if (!allowed) {
    const { data: eventRow } = await supabaseAdmin
      .from("events")
      .select("responsible_user_id")
      .eq("id", listRow.event_id)
      .single();
    allowed = eventRow?.responsible_user_id === current.appUserId;
  }
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error: insertErr } = await supabaseAdmin
    .from("attendance_people")
    .insert({ attendance_list_id: listId, person_name: trimmed })
    .select()
    .single();
  if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 400 });

  await supabaseAdmin
    .from("attendance_lists")
    .update({ total_people: (listRow?.total_people ?? 0) + 1 })
    .eq("id", listId);

  return NextResponse.json({ data });
}
