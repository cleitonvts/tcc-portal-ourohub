"use client";

import { Event } from "../types";
import PhotoSection from "./PhotoSection";
import AttendanceSection from "./AttendanceSection";
import PdfSection from "./PdfSection";

interface EventCardProps {
  event: Event;
  sensibilizedCount: number;
  onRefresh: () => void;
}

export default function EventCard({
  event,
  sensibilizedCount,
  onRefresh,
}: EventCardProps) {
  const eventDate = new Date(event.event_date).toLocaleDateString("pt-BR");

  return (
    <div className="bg-white rounded-lg shadow-lg overflow-hidden relative">
      {/* Cabeçalho com background color diferente */}
      <div className="bg-slate-100 px-6 py-4 border-b">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="text-xl font-semibold">{event.title}</h3>
            <p className="text-sm text-gray-600 mt-1">{eventDate}</p>
            {event.description && (
              <p className="text-sm text-gray-500 mt-2">{event.description}</p>
            )}
          </div>
        </div>
      </div>

      {/* Badge no canto inferior direito */}
      <div className="absolute bottom-2 right-3 text-xs bg-slate-200 px-2 py-1 rounded">
        Pessoas sensibilizadas: {sensibilizedCount}
      </div>

      {/* Grid com 3 subcards */}
      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <PhotoSection eventId={event.id} onRefresh={onRefresh} />
        <AttendanceSection eventId={event.id} onRefresh={onRefresh} />
        <PdfSection eventId={event.id} onRefresh={onRefresh} />
      </div>
    </div>
  );
}
