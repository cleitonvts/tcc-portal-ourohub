import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  let id = (params?.id || "").trim();
  if (!id) {
    try {
      const url = new URL(req.url);
      const segments = url.pathname.split("/").filter(Boolean);
      const idx = segments.indexOf("events");
      if (idx >= 0 && segments[idx + 1]) {
        id = decodeURIComponent(segments[idx + 1]);
      }
    } catch {}
  }
  if (!id) return NextResponse.json({ error: "empty id" }, { status: 400 });
  const { title, description, eventDate, responsibleClerkId } = await req.json();

  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  // Load event to check permission and current responsible
  const { data: ev, error: e0 } = await supabaseAdmin
    .from("events")
    .select("id, responsible_user_id")
    .eq("id", id)
    .single();
  if (e0 || !ev) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  // Resolve current's app user id
  const isResponsible = ev.responsible_user_id === current.appUserId;
  const isAdmin = current.role === "admin";
  if (!isAdmin && !isResponsible) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const update: any = {};
  if (typeof title !== "undefined") update.title = title;
  if (typeof description !== "undefined") update.description = description;
  if (typeof eventDate !== "undefined") update.event_date = eventDate;

  // Only admin can change responsible
  if (typeof responsibleClerkId !== "undefined") {
    if (!isAdmin) return NextResponse.json({ error: "Only admin can change responsible" }, { status: 403 });
    if (responsibleClerkId === null) {
      update.responsible_user_id = null;
    } else {
      const { data: userRow, error: uerr } = await supabaseAdmin
        .from("app_users")
        .select("id")
        .eq("clerk_id", responsibleClerkId)
        .single();
      if (uerr) return NextResponse.json({ error: "Responsible user not found" }, { status: 400 });
      update.responsible_user_id = userRow.id;
    }
  }

  const { data, error } = await supabaseAdmin
    .from("events")
    .update(update)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}
