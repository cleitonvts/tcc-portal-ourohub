import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireRole } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { name, description, ownerClerkId } = await req.json();

  // Only admins can create bolsas
  const current = await requireRole("admin", req);

  if (!name) {
    return NextResponse.json({ error: "Invalid fields" }, { status: 400 });
  }

  let owner_user_id: string | null = null;
  if (ownerClerkId) {
    // Resolve owner user id from clerk id
    const { data: userRow, error: uerr } = await supabaseAdmin
      .from("app_users")
      .select("id")
      .eq("clerk_id", ownerClerkId)
      .single();
    if (uerr) {
      return NextResponse.json({ error: "Owner user not found" }, { status: 400 });
    }
    owner_user_id = userRow.id;
  }

  const { data, error } = await supabaseAdmin
    .from("bolsas")
    .insert({
      name,
      description: description || null,
      created_by: current.appUserId,
      owner_user_id: owner_user_id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}
