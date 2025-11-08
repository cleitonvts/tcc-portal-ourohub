import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireRole } from "@/lib/auth";

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const { id } = params;
  const { name, description, ownerClerkId } = await req.json();

  // Admin only
  await requireRole("admin", req);

  let owner_user_id: string | null | undefined = undefined; // undefined => no change
  if (typeof ownerClerkId !== "undefined") {
    if (ownerClerkId === null) {
      owner_user_id = null;
    } else {
      const { data: userRow, error: uerr } = await supabaseAdmin
        .from("app_users")
        .select("id")
        .eq("clerk_id", ownerClerkId)
        .single();
      if (uerr) return NextResponse.json({ error: "Owner user not found" }, { status: 400 });
      owner_user_id = userRow.id;
    }
  }

  const update: any = {};
  if (typeof name !== "undefined") update.name = name;
  if (typeof description !== "undefined") update.description = description;
  if (typeof owner_user_id !== "undefined") update.owner_user_id = owner_user_id;

  const { data, error } = await supabaseAdmin
    .from("bolsas")
    .update(update)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data });
}
