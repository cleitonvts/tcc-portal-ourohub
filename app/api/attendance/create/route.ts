import { NextResponse, NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { eventId, title, listDate, totalPeople, people } = await req.json();
  const current = await getCurrentUser(req);
  if (!current) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  if (!Array.isArray(people) || people.length !== Number(totalPeople))
    return NextResponse.json({ error: "people length must match totalPeople" }, { status: 400 });

  // Permission: admin or responsible of event
  const { data: ev, error: evErr } = await supabaseAdmin
    .from("events")
    .select("id, responsible_user_id")
    .eq("id", eventId)
    .single();
  if (evErr || !ev) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  const allowed = current.role === "admin" || ev.responsible_user_id === current.appUserId;
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data: list, error: e1 } = await supabaseAdmin
    .from("attendance_lists")
    .insert({ 
      event_id: eventId, 
      title, 
      list_date: listDate, 
      total_people: totalPeople, 
      created_by: current.appUserId 
    })
    .select()
    .single();
    
  if (e1) return NextResponse.json({ error: e1.message }, { status: 400 });

  const rows = people.map((p: string) => ({ 
    attendance_list_id: list.id, 
    person_name: p 
  }));
  
  const { error: e2 } = await supabaseAdmin.from("attendance_people").insert(rows);
  
  if (e2) return NextResponse.json({ error: e2.message }, { status: 400 });

  return NextResponse.json({ listId: list.id, ok: true });
}






