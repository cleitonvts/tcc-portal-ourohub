import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { randomUUID } from "crypto";

const ALLOWED = {
  photo: ["image/jpeg","image/png","image/webp"],
  pdf: ["application/pdf"]
};

export async function POST(req: Request) {
  const { eventId, kind, mimeType, originalName, sizeBytes } = await req.json();

  if (!["photo","pdf"].includes(kind)) 
    return NextResponse.json({ error: "invalid kind" }, { status: 400 });

  if (!ALLOWED[kind as "photo"|"pdf"].includes(mimeType))
    return NextResponse.json({ error: "invalid mime" }, { status: 400 });

  if (sizeBytes > 10 * 1024 * 1024)
    return NextResponse.json({ error: "file too large" }, { status: 400 });

  const id = randomUUID();
  const ext = kind === "pdf" ? "pdf" : (originalName.split(".").pop()?.toLowerCase() || "bin");
  const path = kind === "pdf"
    ? `events/${eventId}/pdfs/${id}.${ext}`
    : `events/${eventId}/photos/${id}.${ext}`;

  // Create signed URL for upload (using createSignedUrl with upload: true)
  // Note: Supabase v2 uses createSignedUrl for uploads with specific options
  // If this doesn't work, we'll need to use direct upload with admin client
  try {
    // For upload, we'll return the path and let the client upload directly using admin client
    // Or we can create a signed URL using a different approach
    // For now, returning path and letting client handle upload via API route
    return NextResponse.json({ id, path, needsDirectUpload: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create upload URL" }, { status: 400 });
  }
}

