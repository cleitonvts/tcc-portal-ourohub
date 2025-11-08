import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

interface Params {
  params: { id: string };
}

export async function GET(req: Request, { params }: Params) {
  let id = (params?.id || "").trim();
  if (!id) {
    try {
      const url = new URL(req.url);
      const parts = url.pathname.split("/").filter(Boolean);
      const idx = parts.indexOf("bolsas");
      if (idx >= 0 && parts[idx + 1]) {
        id = decodeURIComponent(parts[idx + 1]);
      }
    } catch {}
  }
  if (!id) return NextResponse.json({ error: "empty id" }, { status: 400 });
  // Busca eventos da bolsa
  const eventsIdsRes = await supabaseAdmin
    .from("events")
    .select("id")
    .eq("bolsa_id", id);
  if (eventsIdsRes.error) {
    return NextResponse.json({ error: eventsIdsRes.error.message }, { status: 400 });
  }
  const ids = (eventsIdsRes.data ?? []).map((e: any) => e.id);
  if (ids.length === 0) {
    return NextResponse.json({ data: [] });
  }

  const { data: lists, error } = await supabaseAdmin
    .from("attendance_lists")
    .select("event_id,total_people")
    .in("event_id", ids);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const counts = ids.reduce<Record<string, number>>((acc, id) => {
    acc[id] = 0;
    return acc;
  }, {});

  (lists ?? []).forEach((list: { event_id: string; total_people: number | null }) => {
    if (!list?.event_id) return;
    counts[list.event_id] = (counts[list.event_id] ?? 0) + (list.total_people ?? 0);
  });

  const response = Object.entries(counts).map(([event_id, sensibilized_count]) => ({
    event_id,
    sensibilized_count,
  }));

  return NextResponse.json({ data: response });
}
