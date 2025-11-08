import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const { path, expiresIn } = await req.json();
    if (!path) {
      return NextResponse.json({ error: "Missing path" }, { status: 400 });
    }

    const ttl = typeof expiresIn === "number" && expiresIn > 0 ? expiresIn : 600;

    const { data, error } = await supabaseAdmin
      .storage
      .from("event-files")
      .createSignedUrl(path, ttl);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ signedUrl: data?.signedUrl });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Failed to create signed URL" }, { status: 500 });
  }
}

