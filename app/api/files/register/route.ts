import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { id, eventId, kind, originalName, mimeType, sizeBytes, storagePath } = await req.json();
  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  // Check permission on event
  const { data: ev, error: evErr } = await supabaseAdmin
    .from("events")
    .select("id, responsible_user_id")
    .eq("id", eventId)
    .single();
  if (evErr || !ev) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  const allowed = current.role === "admin" || ev.responsible_user_id === current.appUserId;
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { error } = await supabaseAdmin.from("files").insert({
    id,
    event_id: eventId,
    kind,
    original_name: originalName,
    mime_type: mimeType,
    size_bytes: sizeBytes,
    storage_path: storagePath,
    created_by: current.appUserId,
  });
  
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  
  return NextResponse.json({ ok: true });
}






