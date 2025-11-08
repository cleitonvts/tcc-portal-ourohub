"use client";

import { useState, useEffect, useRef, ChangeEvent } from "react";
import { ListPlus, Trash2, UserRoundPlus, Check, X } from "lucide-react";
import { supabaseClient } from "@/lib/supabaseClient";
import { AttendanceList, AttendancePerson } from "@/types";

interface AttendanceSectionProps {
  eventId: string;
  onRefresh: () => void;
}

export default function AttendanceSection({
  eventId,
  onRefresh,
}: AttendanceSectionProps) {
  const [lists, setLists] = useState<
    (AttendanceList & { people: AttendancePerson[] })[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    listDate: "",
    totalPeople: 0,
  });
  const [peopleNames, setPeopleNames] = useState<string[]>([]);
  const [csvNames, setCsvNames] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<(AttendanceList & { people: AttendancePerson[] }) | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [listEditState, setListEditState] = useState<{
    id: string;
    field: "title" | "date";
    value: string;
  } | null>(null);
  const [listEditSubmitting, setListEditSubmitting] = useState(false);
  const [personEditState, setPersonEditState] = useState<{ id: string; value: string } | null>(null);
  const [personEditSubmitting, setPersonEditSubmitting] = useState(false);
  const [addingPersonFor, setAddingPersonFor] = useState<string | null>(null);
  const [addingPersonName, setAddingPersonName] = useState("");
  const [addingPersonSubmitting, setAddingPersonSubmitting] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadLists();
  }, [eventId]);

  useEffect(() => {
    // Update manual input slots based on totalPeople minus names imported via CSV
    const total = Number(formData.totalPeople) || 0;
    const manualSlots = Math.max(total - csvNames.length, 0);
    setPeopleNames((prev) => {
      if (manualSlots === prev.length) return prev;
      const next = Array(manualSlots).fill("");
      for (let i = 0; i < manualSlots; i += 1) {
        next[i] = prev[i] ?? "";
      }
      return next;
    });
  }, [formData.totalPeople, csvNames.length]);

  async function loadLists() {
    // Load lists
    const { data: listsData, error: listsError } = await supabaseClient
      .from("attendance_lists")
      .select("*")
      .eq("event_id", eventId)
      .order("list_date", { ascending: false });

    if (listsError || !listsData) {
      setLoading(false);
      return;
    }

    // Load people for each list
    const listsWithPeople = await Promise.all(
      listsData.map(async (list) => {
        const { data: peopleData } = await supabaseClient
          .from("attendance_people")
          .select("*")
          .eq("attendance_list_id", list.id)
          .order("person_name");

        return {
          ...list,
          people: peopleData || [],
        };
      })
    );

    setLists(listsWithPeople);
    setLoading(false);
  }

  function parseCsvNames(raw: string): string[] {
    const rows = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (rows.length > 0 && /^nome/i.test(rows[0])) {
      rows.shift();
    }
    return rows;
  }

  async function handleCsvUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      alert("Envie um arquivo .csv");
      e.target.value = "";
      return;
    }

    try {
      const content = await file.text();
      const names = parseCsvNames(content);
      if (names.length === 0) {
        alert("O arquivo CSV está vazio.");
      } else {
        setCsvNames(names);
        setFormData((prev) => {
          const currentTotal = Number(prev.totalPeople) || 0;
          if (names.length > currentTotal) {
            return { ...prev, totalPeople: names.length };
          }
          return prev;
        });
      }
    } catch (err) {
      alert("Não foi possível ler o arquivo CSV.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    const total = Number(formData.totalPeople) || 0;
    if (total <= 0) {
      alert("Informe a quantidade total de pessoas.");
      setSubmitting(false);
      return;
    }

    if (csvNames.length > total) {
      alert("O CSV possui mais nomes do que o total informado.");
      setSubmitting(false);
      return;
    }

    const manualSlots = Math.max(total - csvNames.length, 0);

    if (peopleNames.length !== manualSlots) {
      alert("Atualize a quantidade total para corresponder aos nomes informados.");
      setSubmitting(false);
      return;
    }

    if (peopleNames.some((name) => !name.trim())) {
      alert("Todos os nomes manuais devem ser preenchidos.");
      setSubmitting(false);
      return;
    }

    const manualNames = peopleNames.map((name) => name.trim());
    const finalNames = [...manualNames, ...csvNames];

    if (finalNames.length !== total) {
      alert("A soma dos nomes manuais e importados deve bater com o total informado.");
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/attendance/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          title: formData.title,
          listDate: formData.listDate,
          totalPeople: formData.totalPeople,
          people: finalNames,
          // createdBy intentionally omitted (server will set default)
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        alert(`Erro: ${error.error}`);
        return;
      }

      setShowModal(false);
      setFormData({ title: "", listDate: "", totalPeople: 0 });
      setPeopleNames([]);
      setCsvNames([]);
      await loadLists();
      onRefresh();
    } catch (err) {
      alert("Erro ao criar lista de presença");
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteModal(list: AttendanceList & { people: AttendancePerson[] }) {
    setDeleteTarget(list);
  }

  function closeDeleteModal() {
    if (deletingId) return;
    setDeleteTarget(null);
  }

  async function handleDeleteList() {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      const res = await fetch(`/api/attendance/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        alert(`Erro ao excluir lista: ${error?.error ?? res.statusText}`);
        return;
      }
      setDeleteTarget(null);
      await loadLists();
      onRefresh();
    } catch (err) {
      alert("Erro ao excluir lista");
    } finally {
      setDeletingId(null);
    }
  }

  function startListEdit(list: AttendanceList & { people: AttendancePerson[] }, field: "title" | "date") {
    setListEditState({
      id: list.id,
      field,
      value:
        field === "title"
          ? list.title
          : (list.list_date?.split("T")[0] ?? list.list_date ?? ""),
    });
  }

  function cancelListEdit() {
    if (listEditSubmitting) return;
    setListEditState(null);
  }

  async function handleListEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!listEditState) return;
    const value = listEditState.value.trim();
    if (!value) {
      alert("Valor inválido");
      return;
    }
    setListEditSubmitting(true);
    try {
      const body: Record<string, string> = {};
      if (listEditState.field === "title") {
        body.title = value;
      } else {
        body.listDate = value;
      }
      const res = await fetch(`/api/attendance/${encodeURIComponent(listEditState.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Erro ao atualizar: ${err?.error ?? res.statusText}`);
        return;
      }
      await loadLists();
      onRefresh();
      cancelListEdit();
    } catch (err) {
      alert("Erro ao atualizar lista");
    } finally {
      setListEditSubmitting(false);
    }
  }

  function startPersonEdit(person: AttendancePerson) {
    setPersonEditState({ id: person.id, value: person.person_name });
  }

  function cancelPersonEdit() {
    if (personEditSubmitting) return;
    setPersonEditState(null);
  }

  async function handlePersonEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!personEditState) return;
    const value = personEditState.value.trim();
    if (!value) {
      alert("Nome inválido");
      return;
    }
    setPersonEditSubmitting(true);
    try {
      const res = await fetch(
        `/api/attendance/people/${encodeURIComponent(personEditState.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ name: value }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Erro ao atualizar nome: ${err?.error ?? res.statusText}`);
        return;
      }
      await loadLists();
      onRefresh();
      cancelPersonEdit();
    } catch (err) {
      alert("Erro ao atualizar nome");
    } finally {
      setPersonEditSubmitting(false);
    }
  }

  function handlePersonKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      cancelPersonEdit();
    }
  }

  function startAddPerson(listId: string) {
    setAddingPersonFor(listId);
    setAddingPersonName("");
  }

  function cancelAddPerson() {
    if (addingPersonSubmitting) return;
    setAddingPersonFor(null);
    setAddingPersonName("");
  }

  async function handleAddPerson(e: React.FormEvent) {
    e.preventDefault();
    if (!addingPersonFor) return;
    const value = addingPersonName.trim();
    if (!value) {
      alert("Informe o nome");
      return;
    }
    setAddingPersonSubmitting(true);
    try {
      const res = await fetch(
        `/api/attendance/${encodeURIComponent(addingPersonFor)}/people`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ name: value }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Erro ao adicionar pessoa: ${err?.error ?? res.statusText}`);
        return;
      }
      await loadLists();
      onRefresh();
      cancelAddPerson();
    } catch (err) {
      alert("Erro ao adicionar pessoa");
    } finally {
      setAddingPersonSubmitting(false);
    }
  }

  const manualSlotsForRender = Math.max(
    (Number(formData.totalPeople) || 0) - csvNames.length,
    0
  );

  if (loading) {
    return <div className="p-4">Carregando...</div>;
  }

  return (
    <>
      {lists.length === 0 ? (
        <div className="w-full" onClick={() => setShowModal(true)}>
          <div
            className="add-photo-tile h-28 rounded-2xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-1 transition-all duration-300 bg-white/5 hover:bg-gradient-to-r hover:from-indigo-500/20 hover:to-purple-500/20 w-full"
            style={{ borderColor: "var(--glass-brd)" }}
          >
            <ListPlus className="plus-icon" size={32} strokeWidth={1.5} aria-hidden="true" />
            <span className="plus-label text-xs">Adicionar lista</span>
          </div>
        </div>
      ) : (
        <div>
          <div className="space-y-5 mb-4">
            {lists.map((list) => {
              const rawDate = list.list_date
                ? list.list_date.includes("T")
                  ? list.list_date.split("T")[0]
                  : list.list_date
                : "";
              const formattedDate = rawDate
                ? new Date(`${rawDate}T00:00:00`).toLocaleDateString("pt-BR")
                : "";
              const missingSlots = Math.max((list.total_people || 0) - list.people.length, 0);

              return (
                <div key={list.id} className="attendance-sheet">
                  <div className="attendance-sheet-header">
                    <div>
                      {listEditState?.id === list.id && listEditState.field === "title" ? (
                        <form onSubmit={handleListEditSubmit} className="flex items-center gap-3 mt-1">
                          <input
                            value={listEditState.value}
                            onChange={(e) =>
                              setListEditState({ ...listEditState, value: e.target.value })
                            }
                            className="attendance-sheet-title bg-black/20 border border-white/10 rounded-md px-3 py-1.5 text-sm"
                            autoFocus
                            disabled={listEditSubmitting}
                          />
                          <button
                            type="submit"
                            className="p-1 rounded-md bg-white/10 text-white hover:bg-white/20 disabled:opacity-60"
                            disabled={listEditSubmitting}
                          >
                            <Check size={14} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            className="p-1 rounded-md bg-white/5 text-white/80 hover:bg-white/10 disabled:opacity-60"
                            onClick={cancelListEdit}
                            disabled={listEditSubmitting}
                          >
                            <X size={14} strokeWidth={1.5} />
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="attendance-sheet-title text-left hover:text-white"
                          onClick={() => startListEdit(list, "title")}
                        >
                          {list.title}
                        </button>
                      )}
                      {listEditState?.id === list.id && listEditState.field === "date" ? (
                        <form onSubmit={handleListEditSubmit} className="flex items-center gap-3 mt-2">
                          <input
                            type="date"
                            value={listEditState.value}
                            onChange={(e) =>
                              setListEditState({ ...listEditState, value: e.target.value })
                            }
                            className="attendance-sheet-date bg-black/20 border border-white/10 rounded-md px-3 py-1.5 text-xs"
                            autoFocus
                            disabled={listEditSubmitting}
                          />
                          <button
                            type="submit"
                            className="p-1 rounded-md bg-white/10 text-white hover:bg-white/20 disabled:opacity-60"
                            disabled={listEditSubmitting}
                          >
                            <Check size={14} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            className="p-1 rounded-md bg-white/5 text-white/80 hover:bg-white/10 disabled:opacity-60"
                            onClick={cancelListEdit}
                            disabled={listEditSubmitting}
                          >
                            <X size={14} strokeWidth={1.5} />
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="attendance-sheet-date text-left hover:text-white/90 block mt-1"
                          onClick={() => startListEdit(list, "date")}
                        >
                          {formattedDate}
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className="inline-flex items-center justify-center rounded-md px-2 py-1 text-xs text-gray-400 hover:text-gray-200 hover:bg-white/5 transition transform hover:-translate-y-0.5 disabled:opacity-60"
                      aria-label="Excluir lista"
                      onClick={() => openDeleteModal(list)}
                      disabled={deletingId === list.id}
                    >
                      <Trash2 size={14} strokeWidth={1.5} />
                    </button>
                  </div>

                  <div className="attendance-sheet-lines">
                    {list.people.length === 0 ? (
                      <div className="attendance-sheet-line">
                        <span className="line-number">01.</span>
                        <span className="line-name line-empty">Sem nomes registrados</span>
                      </div>
                    ) : (
                      list.people.map((person, idx) => {
                        const isEditing = personEditState?.id === person.id;
                        return (
                          <div key={person.id} className="attendance-sheet-line">
                            <span className="line-number">
                              {String(idx + 1).padStart(2, "0")}.
                            </span>
                            <span className="line-name flex items-center gap-2">
                              {isEditing ? (
                                <form
                                  className="flex items-center gap-3 flex-1"
                                  onSubmit={handlePersonEditSubmit}
                                >
                                  <input
                                    value={personEditState?.value ?? ""}
                                    onChange={(e) =>
                                      setPersonEditState({
                                        id: person.id,
                                        value: e.target.value,
                                      })
                                    }
                                    onKeyDown={handlePersonKeyDown}
                                    className="flex-1 bg-black/20 border border-white/10 rounded-md px-3 py-1.5 text-sm"
                                    autoFocus
                                    disabled={personEditSubmitting}
                                  />
                                  <button
                                    type="submit"
                                    className="p-1 rounded-md bg-white/10 text-white hover:bg-white/20 disabled:opacity-60"
                                    disabled={personEditSubmitting}
                                  >
                                    <Check size={14} strokeWidth={1.5} />
                                  </button>
                                  <button
                                    type="button"
                                    className="p-1 rounded-md bg-white/5 text-white/80 hover:bg-white/15 disabled:opacity-60"
                                    onClick={cancelPersonEdit}
                                    disabled={personEditSubmitting}
                                  >
                                    <X size={14} strokeWidth={1.5} />
                                  </button>
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  className="text-left flex-1 truncate hover:text-white/90"
                                  onClick={() => startPersonEdit(person)}
                                >
                                  {person.person_name}
                                </button>
                              )}
                            </span>
                          </div>
                        );
                      })
                    )}

                    {Array.from({ length: missingSlots }).map((_, idx) => (
                        <div key={`${list.id}-empty-${idx}`} className="attendance-sheet-line">
                          <span className="line-number">
                            {String(list.people.length + idx + 1).padStart(2, "0")}.
                          </span>
                          <span className="line-name line-empty">—</span>
                        </div>
                    ))}
                  </div>

                  <div className="attendance-sheet-footer flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      className="inline-flex w-full sm:w-auto items-center gap-2 rounded-md border border-white/10 px-3 py-1.5 text-xs text-white/80 hover:text-white hover:bg-white/5 transition"
                      onClick={() => startAddPerson(list.id)}
                      disabled={addingPersonSubmitting && addingPersonFor === list.id}
                    >
                      <UserRoundPlus size={16} strokeWidth={1.5} />
                      Adicionar participante
                    </button>
                    <span className="attendance-sheet-count text-right sm:text-right">
                      Pessoas: {list.total_people}
                    </span>
                  </div>

                  {addingPersonFor === list.id && (
                    <form
                      onSubmit={handleAddPerson}
                      className="mt-3 flex items-center gap-3 border border-white/20 rounded-lg px-3 py-2 bg-black/20"
                    >
                      <input
                        type="text"
                        value={addingPersonName}
                        onChange={(e) => setAddingPersonName(e.target.value)}
                        className="flex-1 bg-transparent outline-none text-sm text-white border border-transparent focus:border-white/40 rounded-md px-3 py-1.5 transition"
                        placeholder="Nome do participante"
                        autoFocus
                        disabled={addingPersonSubmitting}
                      />
                      <button
                        type="submit"
                        className="p-1 rounded-md bg-white/10 text-white hover:bg-white/20 disabled:opacity-60"
                        disabled={addingPersonSubmitting}
                      >
                        <Check size={14} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        className="p-1 rounded-md bg-white/5 text-white/80 hover:bg-white/15 disabled:opacity-60"
                        onClick={cancelAddPerson}
                        disabled={addingPersonSubmitting}
                      >
                        <X size={14} strokeWidth={1.5} />
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
          <div className="w-full" onClick={() => setShowModal(true)}>
            <div
              className="add-photo-tile h-16 rounded-2xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-1 transition-all duration-300 bg-white/5 hover:bg-gradient-to-r hover:from-indigo-500/20 hover:to-purple-500/20 w-full"
              style={{ borderColor: "var(--glass-brd)" }}
            >
              <ListPlus className="plus-icon" size={24} strokeWidth={1.5} aria-hidden="true" />
              <span className="plus-label text-xs">Adicionar lista</span>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center bg-[#050713]/70 backdrop-blur-md px-4">
          <div className="glass-card w-full max-w-md p-6 border border-white/15 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-semibold mb-4">
              Nova Lista de Presença
            </h3>

            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">
                  Título *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-md"
                  required
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Data *</label>
                <input
                  type="date"
                  value={formData.listDate}
                  onChange={(e) =>
                    setFormData({ ...formData, listDate: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-md"
                  required
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">
                  Quantidade de Pessoas *
                </label>
                <input
                  type="number"
                  min="1"
                  value={formData.totalPeople || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      totalPeople: parseInt(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-md"
                  required
                />
              </div>

              <div className="mb-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => csvInputRef.current?.click()}
                  className="w-full border-2 border-dashed rounded-xl p-2 text-sm hover:bg-white/5 transition"
                  style={{ borderColor: "var(--glass-brd)" }}
                >
                  {csvNames.length > 0
                    ? `CSV carregado: ${csvNames.length} nomes`
                    : "Importar nomes via CSV"}
                </button>
                <p className="text-xs text-white/60">
                  O arquivo deve conter apenas uma coluna com os nomes.
                </p>
                {csvNames.length > 0 && (
                  <div className="max-h-28 overflow-y-auto text-xs text-white/70 border border-white/10 rounded-lg p-2 space-y-1">
                    {csvNames.map((name, idx) => (
                      <div key={`${name}-${idx}`} className="flex items-center gap-2">
                        <span className="opacity-60">{String(idx + 1).padStart(2, "0")}.</span>
                        <span>{name}</span>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleCsvUpload}
                />
              </div>

              {manualSlotsForRender > 0 && (
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">
                    Nomes manuais ({manualSlotsForRender})
                  </label>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {peopleNames.map((_, index) => (
                      <input
                        key={index}
                        type="text"
                        value={peopleNames[index] || ""}
                        onChange={(e) => {
                          const newNames = [...peopleNames];
                          newNames[index] = e.target.value;
                          setPeopleNames(newNames);
                        }}
                        className="w-full px-3 py-2 border rounded-md"
                        placeholder={`Nome ${index + 1}`}
                        required
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setFormData({ title: "", listDate: "", totalPeople: 0 });
                    setPeopleNames([]);
                    setCsvNames([]);
                  }}
                  className="signout px-3 py-1.5 text-sm rounded-md"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="signout px-3 py-1.5 text-sm rounded-md disabled:opacity-60"
                >
                  {submitting ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[185] flex items-center justify-center bg-[#050713]/70 backdrop-blur-md px-4">
          <div className="glass-card w-full max-w-md p-6 border border-white/15 text-center space-y-4">
            <h3 className="text-xl font-semibold">Excluir lista</h3>
            <p className="text-sm text-white/80">
              Tem certeza que deseja excluir <strong>{deleteTarget.title}</strong>?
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
                onClick={handleDeleteList}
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
