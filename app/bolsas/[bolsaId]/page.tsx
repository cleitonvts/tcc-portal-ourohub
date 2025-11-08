"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, usePathname } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";

interface Bolsa {
  id: string;
  name: string;
  description: string | null;
}

interface Event {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  created_at: string;
}

interface EventPeopleCount {
  event_id: string;
  sensibilized_count: number;
}

export default function BolsaPage() {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = (params as any)?.bolsaId as string | string[] | undefined;
  const fromParams = decodeURIComponent(Array.isArray(raw) ? raw[0] : (raw ?? ""))?.trim();
  const fromPath = (pathname || "").split("/").filter(Boolean).pop() || "";
  const bolsaId = (fromParams || fromPath).trim();
  console.log("[BolsaPage] params=", params, "raw=", raw, "pathname=", pathname, "resolvedId=", bolsaId);

  const [bolsa, setBolsa] = useState<Bolsa | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [peopleCounts, setPeopleCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    eventDate: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    eventDate: "",
  });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);

  useEffect(() => {
    if (!bolsaId || bolsaId === "undefined") {
      console.log("[BolsaPage] Skipping load, invalid bolsaId:", bolsaId);
      return;
    }
    console.log("[BolsaPage] Calling loadData for:", bolsaId);
    loadData();
  }, [bolsaId]);

  async function loadData() {
    if (!bolsaId || bolsaId === "undefined") return;
    // Bolsa via API (service role)
    console.log("[BolsaPage] Fetch bolsa", bolsaId);
    const bolsaRes = await fetch(`/api/bolsas/${encodeURIComponent(bolsaId)}`);
    const bolsaJson = await bolsaRes.json();
    console.log("[BolsaPage] bolsaRes status=", bolsaRes.status, "json=", bolsaJson);
    if (!bolsaRes.ok || !bolsaJson.data) {
      const msg = bolsaJson?.error ? `Erro: ${bolsaJson.error}` : "Bolsa não encontrada";
      alert(msg);
      router.push("/admin/bolsas");
      return;
    }
    setBolsa(bolsaJson.data);

    // Events via API
    console.log("[BolsaPage] Fetch events for", bolsaId);
    const eventsRes = await fetch(`/api/bolsas/${encodeURIComponent(bolsaId)}/events`);
    const eventsJson = await eventsRes.json();
    console.log("[BolsaPage] eventsRes status=", eventsRes.status, "json=", eventsJson);
    if (eventsRes.ok) {
      setEvents(eventsJson.data ?? []);
    }

    // People counts via API
    console.log("[BolsaPage] Fetch people-count for", bolsaId);
    const countsRes = await fetch(`/api/bolsas/${encodeURIComponent(bolsaId)}/people-count`);
    const countsJson = await countsRes.json();
    console.log("[BolsaPage] countsRes status=", countsRes.status, "json=", countsJson);
    if (countsRes.ok && Array.isArray(countsJson.data)) {
      const counts: Record<string, number> = {};
      countsJson.data.forEach((item: EventPeopleCount) => {
        counts[item.event_id] = item.sensibilized_count;
      });
      setPeopleCounts(counts);
    }

    setLoading(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch("/api/events/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bolsaId,
          title: formData.title,
          description: formData.description,
          eventDate: formData.eventDate,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        alert(`Erro: ${error.error}`);
        return;
      }

      setFormData({ title: "", description: "", eventDate: "" });
      await loadData();
      setShowForm(false);
    } catch (err) {
      alert("Erro ao criar evento");
    } finally {
      setSubmitting(false);
    }
  }

  function openEditModal(event: Event) {
    setEditingEvent(event);
    setEditForm({
      title: event.title,
      description: event.description ?? "",
      eventDate: event.event_date ? event.event_date.slice(0, 10) : "",
    });
  }

  function closeEditModal() {
    setEditingEvent(null);
    setEditForm({ title: "", description: "", eventDate: "" });
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEvent) return;

    setEditSubmitting(true);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(editingEvent.id)}/update`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editForm.title,
          description: editForm.description,
          eventDate: editForm.eventDate,
        }),
        credentials: "include",
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        alert(`Erro: ${error?.error ?? res.statusText}`);
        return;
      }

      closeEditModal();
      await loadData();
    } catch (err) {
      alert("Erro ao atualizar evento");
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleDeleteEvent(eventId: string) {
    setDeletingId(eventId);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventId)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        alert(`Erro: ${error?.error ?? res.statusText}`);
        return;
      }
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      alert("Erro ao excluir evento");
    } finally {
      setDeletingId(null);
    }
  }

  function closeDeleteModal() {
    if (deletingId) return;
    setDeleteTarget(null);
  }

  if (loading) {
    return <div className="p-8">Carregando...</div>;
  }

  if (!bolsa) {
    return null;
  }

  return (
    <>
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mt-20 mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">{bolsa.name}</h1>
          {bolsa.description && (
            <p className="text-gray-600 mt-2">{bolsa.description}</p>
          )}
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="btn btn-white pulse-glow-acc-2 text-sm"
        >
          {showForm ? "Cancelar" : "Adicionar"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-8 p-6 glass-card">
        <h2 className="text-xl font-semibold mb-4">Criar Novo Evento</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Título *</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border rounded-md"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Data do Evento *</label>
            <input
              type="date"
              value={formData.eventDate}
              onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
              className="w-full px-3 py-2 border rounded-md"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Descrição</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border rounded-md"
            />
          </div>
        </div>

          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="signout px-3 py-1.5 text-sm rounded-md"
            >
              <span className="label">Cancelar</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="signout px-3 py-1.5 text-sm rounded-md"
            >
              <span className="label">{submitting ? "Criando..." : "Criar Evento"}</span>
            </button>
          </div>
      </form>
      )}

      <div
        className="container relative"
        style={{ paddingLeft: 0, paddingRight: 0 }}
      >
        <div className="overflow-x-auto" style={{ paddingTop: 15 }}>
          {events.length === 0 ? (
            <div className="text-gray-500">Nenhum evento criado ainda.</div>
          ) : (
            <div className="cards-row min-h-[11rem]" role="list" aria-label="Lista de eventos">
              {events.map((event) => {
                const eventDate = new Date(event.event_date).toLocaleDateString("pt-BR");
                const count = peopleCounts[event.id] || 0;
                return (
                  <div
                    key={event.id}
                    className="card card-fat flex flex-col justify-between cursor-pointer"
                    role="listitem"
                    aria-labelledby={`event-title-${event.id}`}
                    onClick={() => router.push(`/events/${encodeURIComponent(event.id)}`)}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 id={`event-title-${event.id}`} className="text-lg font-semibold">{event.title}</h3>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-500">{eventDate}</span>
                          <button
                            type="button"
                            className="inline-flex items-center justify-center rounded-md px-2 py-1 text-xs text-gray-500 transition transform hover:-translate-y-0.5 hover:bg-white/10 hover:text-gray-300 disabled:opacity-60"
                            aria-label="Excluir evento"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(event);
                            }}
                            disabled={deletingId === event.id}
                          >
                            <Trash2 size={14} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                      {event.description && (
                        <p className="text-sm mt-2 line-clamp-3">{event.description}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-4" onClick={(e) => e.stopPropagation()}>
                      <div
                        className="text-xs px-2 py-1 border bg-transparent"
                        style={{ borderColor: 'var(--glass-brd)', borderRadius: 'var(--radius-2xl)', color: 'var(--muted)' }}
                      >
                        Pessoas sensibilizadas: {count}
                      </div>
                      <button
                        type="button"
                        className="signout px-3 py-1.5 text-xs rounded-md inline-flex items-center gap-1"
                        onClick={() => openEditModal(event)}
                        disabled={deletingId === event.id}
                      >
                        <Pencil size={14} strokeWidth={1.5} />
                        Editar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
      {editingEvent && (
        <div className="fixed inset-0 z-[190] flex items-center justify-center bg-[#050713]/70 backdrop-blur-md px-4">
          <div className="glass-card w-full max-w-lg p-6 border border-white/15 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-semibold mb-4">Editar Evento</h3>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Título *</label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Data *</label>
                <input
                  type="date"
                  value={editForm.eventDate}
                  onChange={(e) => setEditForm({ ...editForm, eventDate: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Descrição</label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-transparent"
                />
              </div>
              <div className="flex items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  className="signout px-3 py-1.5 text-sm rounded-md"
                  onClick={closeEditModal}
                  disabled={editSubmitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="signout px-3 py-1.5 text-sm rounded-md"
                  disabled={editSubmitting}
                >
                  {editSubmitting ? "Salvando..." : "Salvar alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[195] flex items-center justify-center bg-[#050713]/70 backdrop-blur-md px-4">
          <div className="glass-card w-full max-w-md p-6 border border-white/15 text-center space-y-4">
            <h3 className="text-xl font-semibold">Excluir evento</h3>
            <p className="text-sm text-white/80">
              Tem certeza que deseja excluir o evento <strong>{deleteTarget.title}</strong>? Essa ação não pode ser desfeita.
            </p>
            <div className="flex items-center justify-between gap-4 pt-2">
              <button
                type="button"
                className="signout px-3 py-1.5 text-sm rounded-md"
                onClick={closeDeleteModal}
                disabled={deletingId === deleteTarget.id}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="signout px-3 py-1.5 text-sm rounded-md"
                onClick={() => handleDeleteEvent(deleteTarget.id)}
                disabled={deletingId === deleteTarget.id}
              >
                {deletingId === deleteTarget.id ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
