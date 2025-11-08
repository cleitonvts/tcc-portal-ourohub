"use client";

import { useEffect, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import PhotoSection from "@/components/PhotoSection";
import AttendanceSection from "@/components/AttendanceSection";
import PdfSection from "@/components/PdfSection";

interface EventData {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
}

export default function EventDashboardPage() {
  const params = useParams();
  const pathname = usePathname();
  const raw = (params as any)?.eventId as string | string[] | undefined;
  const fromParams = decodeURIComponent(Array.isArray(raw) ? raw[0] : (raw ?? ""))?.trim();
  const fromPath = (pathname || "").split("/").filter(Boolean).pop() || "";
  const eventId = (fromParams || fromPath).trim();

  const [event, setEvent] = useState<EventData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!eventId || eventId === "undefined") return;
    (async () => {
      const res = await fetch(`/api/events/${encodeURIComponent(eventId)}`);
      const json = await res.json();
      if (res.ok) setEvent(json.data);
      setLoading(false);
    })();
  }, [eventId]);

  if (loading) return <div className="p-8">Carregando...</div>;
  if (!event) return <div className="p-8">Evento não encontrado.</div>;

  return (
    <div className="min-h-screen pt-28 pb-12">
      <div className="container">
        <header className="mb-6">
          <h1 className="text-3xl font-bold">{event.title}</h1>
        </header>

        <section className="glass-card p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Fotos</h2>
            <PhotoSection eventId={event.id} onRefresh={() => {}} bare />
        </section>

        <section className="glass-card p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Lista de Presença</h2>
          <AttendanceSection eventId={event.id} onRefresh={() => {}} />
        </section>

        <section className="glass-card p-6">
          <h2 className="text-xl font-semibold mb-4">Outros Arquivos</h2>
          <PdfSection eventId={event.id} onRefresh={() => {}} />
        </section>
      </div>
    </div>
  );
}
