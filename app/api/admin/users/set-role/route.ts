import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireRole, AppRole } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { clerkId, role } = await req.json();
  await requireRole("admin", req);
  if (!clerkId || !role || !["admin","bolsista"].includes(role)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  // Ensure user exists
  const { data: userRow } = await supabaseAdmin
    .from("app_users")
    .select("id")
    .eq("clerk_id", clerkId)
    .single();
  if (!userRow) {
    const { error: ce } = await supabaseAdmin.from("app_users").insert({ clerk_id: clerkId, role: role as AppRole });
    if (ce) return NextResponse.json({ error: ce.message }, { status: 400 });
  } else {
    const { error: ue } = await supabaseAdmin
      .from("app_users")
      .update({ role: role as AppRole })
      .eq("clerk_id", clerkId);
    if (ue) return NextResponse.json({ error: ue.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
