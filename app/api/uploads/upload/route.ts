import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { randomUUID } from "crypto";
import { getCurrentUser } from "@/lib/auth";

const ALLOWED = {
  photo: ["image/jpeg","image/png","image/webp"],
  pdf: ["application/pdf"]
};

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const eventId = formData.get('eventId') as string;
    const kind = formData.get('kind') as string;

    if (!file || !eventId || !kind) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (!["photo","pdf"].includes(kind)) {
      return NextResponse.json({ error: "invalid kind" }, { status: 400 });
    }

    if (!ALLOWED[kind as "photo"|"pdf"].includes(file.type)) {
      return NextResponse.json({ error: "invalid mime type" }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "file too large" }, { status: 400 });
    }

    // Auth and permission: admin or responsible of event
    const current = await getCurrentUser(req);
    if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    const { data: ev, error: evErr } = await supabaseAdmin
      .from("events")
      .select("id, responsible_user_id")
      .eq("id", eventId)
      .single();
    if (evErr || !ev) return NextResponse.json({ error: "Event not found" }, { status: 404 });
    const allowed = current.role === "admin" || ev.responsible_user_id === current.appUserId;
    if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const id = randomUUID();
    const ext = kind === "pdf" ? "pdf" : (file.name.split(".").pop()?.toLowerCase() || "bin");
    const path = kind === "pdf"
      ? `events/${eventId}/pdfs/${id}.${ext}`
      : `events/${eventId}/photos/${id}.${ext}`;

    // Upload file using admin client
    const { data: uploadData, error: uploadError } = await supabaseAdmin
      .storage
      .from("event-files")
      .upload(path, file, {
        contentType: file.type,
        upsert: false
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 400 });
    }

    return NextResponse.json({ 
      id, 
      path: uploadData.path,
      success: true 
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Upload failed" }, { status: 500 });
  }
}






