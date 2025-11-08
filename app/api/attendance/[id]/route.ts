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

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const listId = extractId(req, params?.id);
  if (!listId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: listRow, error } = await supabaseAdmin
    .from("attendance_lists")
    .select("id, event_id, created_by")
    .eq("id", listId)
    .single();

  if (error || !listRow) {
    return NextResponse.json({ error: error?.message ?? "Lista não encontrada" }, { status: 404 });
  }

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

  const { error: delErr } = await supabaseAdmin.from("attendance_lists").delete().eq("id", listId);
  if (delErr) return NextResponse.json({ error: delErr.message }, { status: 400 });

  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const listId = extractId(req, params?.id);
  if (!listId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const { title, listDate, totalPeople } = await req.json();

  if (
    typeof title === "undefined" &&
    typeof listDate === "undefined" &&
    typeof totalPeople === "undefined"
  ) {
    return NextResponse.json({ error: "Nada para atualizar" }, { status: 400 });
  }

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: listRow, error } = await supabaseAdmin
    .from("attendance_lists")
    .select("id, event_id, created_by")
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

  const payload: Record<string, string | number> = {};
  if (typeof title !== "undefined") payload.title = String(title);
  if (typeof listDate !== "undefined") payload.list_date = String(listDate);
  if (typeof totalPeople !== "undefined") payload.total_people = Number(totalPeople);

  const { data, error: updateErr } = await supabaseAdmin
    .from("attendance_lists")
    .update(payload)
    .eq("id", listId)
    .select()
    .single();

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 400 });

  return NextResponse.json({ data });
}
