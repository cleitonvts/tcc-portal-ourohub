import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { bolsaId, title, description, eventDate, responsibleClerkId } = await req.json();

  // Current user via Clerk
  const current = await getCurrentUser(req);

  if (!bolsaId || !title || !eventDate) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  // Determine responsible user
  let responsible_user_id: string | null = null;
  if (responsibleClerkId) {
    // Admin can set anyone; bolsista cannot set others
    if (current.role !== "admin" && responsibleClerkId !== current.clerkId) {
      return NextResponse.json({ error: "Not allowed to set responsible" }, { status: 403 });
    }
    const { data: userRow, error: uerr } = await supabaseAdmin
      .from("app_users")
      .select("id")
      .eq("clerk_id", responsibleClerkId)
      .single();
    if (uerr) return NextResponse.json({ error: "Responsible user not found" }, { status: 400 });
    responsible_user_id = userRow.id;
  } else {
    // Default: current user
    responsible_user_id = current.appUserId;
  }

  const { data, error } = await supabaseAdmin
    .from("events")
    .insert({
      bolsa_id: bolsaId,
      title,
      description: description || null,
      event_date: eventDate,
      created_by: current.appUserId,
      responsible_user_id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}
