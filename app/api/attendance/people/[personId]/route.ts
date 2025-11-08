import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

async function fetchPerson(personId: string) {
  const { data, error } = await supabaseAdmin
    .from("attendance_people")
    .select("id, attendance_list_id, person_name, list:attendance_lists(id, event_id, created_by, total_people)")
    .eq("id", personId)
    .single();
  if (error || !data) return { error, data: null };
  const list = data.list;
  return { data: { ...data, list } };
}

function extractPersonId(req: NextRequest, paramsId?: string): string | null {
  let id = (paramsId || "").trim();
  if (id) return id;
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const idx = parts.indexOf("people");
    if (idx >= 0 && parts[idx + 1]) {
      id = decodeURIComponent(parts[idx + 1]);
    }
  } catch {}
  return id || null;
}

export async function PATCH(req: NextRequest, { params }: { params: { personId: string } }) {
  const personId = extractPersonId(req, params.personId);
  if (!personId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const { name } = await req.json();
  const trimmed = (name ?? "").trim();
  if (!trimmed) return NextResponse.json({ error: "Nome inválido" }, { status: 400 });

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: personRow, error } = await fetchPerson(personId);
  if (error || !personRow) return NextResponse.json({ error: "Pessoa não encontrada" }, { status: 404 });

  const list = personRow.list;
  if (!list) return NextResponse.json({ error: "Lista não encontrada" }, { status: 404 });

  let allowed = current.role === "admin" || list.created_by === current.appUserId;
  if (!allowed) {
    const { data: eventRow } = await supabaseAdmin
      .from("events")
      .select("responsible_user_id")
      .eq("id", list.event_id)
      .single();
    allowed = eventRow?.responsible_user_id === current.appUserId;
  }
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error: updateErr } = await supabaseAdmin
    .from("attendance_people")
    .update({ person_name: trimmed })
    .eq("id", personId)
    .select()
    .single();
  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 400 });

  return NextResponse.json({ data });
}

export async function DELETE(req: NextRequest, { params }: { params: { personId: string } }) {
  const personId = extractPersonId(req, params.personId);
  if (!personId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: personRow, error } = await fetchPerson(personId);
  if (error || !personRow) return NextResponse.json({ error: "Pessoa não encontrada" }, { status: 404 });

  const list = personRow.list;
  if (!list) return NextResponse.json({ error: "Lista não encontrada" }, { status: 404 });

  let allowed = current.role === "admin" || list.created_by === current.appUserId;
  if (!allowed) {
    const { data: eventRow } = await supabaseAdmin
      .from("events")
      .select("responsible_user_id")
      .eq("id", list.event_id)
      .single();
    allowed = eventRow?.responsible_user_id === current.appUserId;
  }
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { error: delErr } = await supabaseAdmin.from("attendance_people").delete().eq("id", personId);
  if (delErr) return NextResponse.json({ error: delErr.message }, { status: 400 });

  await supabaseAdmin
    .from("attendance_lists")
    .update({ total_people: Math.max((list.total_people ?? 1) - 1, 0) })
    .eq("id", list.id);

  return NextResponse.json({ ok: true });
}
