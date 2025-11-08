import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

async function resolveFile(id: string) {
  const { data, error } = await supabaseAdmin
    .from("files")
    .select("id, event_id, storage_path, created_by")
    .eq("id", id)
    .single();
  if (error || !data) return { error };
  return { data };
}

async function canManageFile(userId: string, role: string, eventId: string, fileCreatedBy: string | null) {
  if (role === "admin") return true;
  if (fileCreatedBy && fileCreatedBy === userId) return true;
  const { data: eventRow } = await supabaseAdmin
    .from("events")
    .select("responsible_user_id")
    .eq("id", eventId)
    .single();
  return eventRow?.responsible_user_id === userId;
}

function extractId(req: NextRequest, paramsId?: string): string | null {
  let id = (paramsId || "").trim();
  if (id) return id;
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const idx = parts.indexOf("files");
    if (idx >= 0 && parts[idx + 1]) {
      id = decodeURIComponent(parts[idx + 1]);
    }
  } catch {}
  return id || null;
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const fileId = extractId(req, params?.id);
  if (!fileId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: fileRow, error } = await resolveFile(fileId);
  if (error || !fileRow) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const allowed = await canManageFile(current.appUserId, current.role, fileRow.event_id, fileRow.created_by ?? null);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { error: storageErr } = await supabaseAdmin.storage.from("event-files").remove([fileRow.storage_path]);
  if (storageErr) return NextResponse.json({ error: storageErr.message }, { status: 400 });

  const { error: deleteErr } = await supabaseAdmin.from("files").delete().eq("id", fileId);
  if (deleteErr) return NextResponse.json({ error: deleteErr.message }, { status: 400 });

  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const fileId = extractId(req, params?.id);
  if (!fileId) return NextResponse.json({ error: "empty id" }, { status: 400 });

  const body = await req.json();
  const originalName = (body?.originalName ?? "").trim();
  if (!originalName) return NextResponse.json({ error: "Nome inválido" }, { status: 400 });

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { data: fileRow, error } = await resolveFile(fileId);
  if (error || !fileRow) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const allowed = await canManageFile(current.appUserId, current.role, fileRow.event_id, fileRow.created_by ?? null);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error: updateErr } = await supabaseAdmin
    .from("files")
    .update({ original_name: originalName })
    .eq("id", fileId)
    .select()
    .single();

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 400 });

  return NextResponse.json({ data });
}
