"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { supabaseClient } from "@/lib/supabaseClient";
import Image from "next/image";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Image as ImageIcon,
  Trash2,
  X,
} from "lucide-react";

/**
 * Evita conflito com o tipo global File do DOM.
 * Ajuste os campos para bater com sua tabela "files".
 */
type DbFile = {
  id: string;
  event_id: string;
  kind: "photo" | string;
  original_name: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  storage_path: string;
  created_at: string;
};

interface PhotoSectionProps {
  eventId: string;
  onRefresh: () => void;
  bare?: boolean;
}

export default function PhotoSection({
  eventId,
  onRefresh,
  bare,
}: PhotoSectionProps) {
  const [files, setFiles] = useState<DbFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DbFile | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameSubmitting, setRenameSubmitting] = useState(false);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabaseClient
      .from("files")
      .select("*")
      .eq("event_id", eventId)
      .eq("kind", "photo")
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      setFiles([]);
      setSignedUrls({});
      setLoading(false);
      return;
    }

    const list = (data ?? []) as DbFile[];
    setFiles(list);

    // Busca URLs assinadas em paralelo
    const entries = await Promise.all(
      list.map(async (f) => {
        try {
          const res = await fetch("/api/storage/signed-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: f.storage_path, expiresIn: 600 }),
          });
          if (!res.ok) return [f.id, ""] as const;
          const j = await res.json();
          return [f.id, j.signedUrl ?? ""] as const;
        } catch {
          return [f.id, ""] as const;
        }
      })
    );

    const urlMap: Record<string, string> = {};
    for (const [id, url] of entries) if (url) urlMap[id] = url;
    setSignedUrls(urlMap);
    setLoading(false);
  }, [eventId]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (lightboxIndex === null) return;
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          typeof prev === "number" && prev > 0 ? prev - 1 : prev
        );
      }
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          typeof prev === "number" && prev < files.length - 1 ? prev + 1 : prev
        );
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, files.length]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (lightboxIndex !== null) {
      document.body.classList.add("lightbox-open");
    } else {
      document.body.classList.remove("lightbox-open");
      setRenamingId(null);
      setRenameValue("");
    }
    return () => document.body.classList.remove("lightbox-open");
  }, [lightboxIndex]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Apenas imagens são permitidas");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert("Arquivo muito grande. Máximo: 10MB");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("eventId", eventId);
      formData.append("kind", "photo");

      const res = await fetch("/api/uploads/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Erro no upload: ${err?.error ?? res.statusText}`);
        return;
      }
      const { id, path } = await res.json();

      const registerRes = await fetch("/api/files/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          eventId,
          kind: "photo",
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          storagePath: path,
        }),
      });

      if (!registerRes.ok) {
        const err = await registerRes.json().catch(() => ({}));
        alert(`Erro ao registrar: ${err?.error ?? registerRes.statusText}`);
        return;
      }

      await loadFiles();
      onRefresh();
    } catch (err) {
      console.error(err);
      alert("Erro ao fazer upload");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function openRename(file: DbFile | null) {
    if (!file) return;
    setRenamingId(file.id);
    setRenameValue(file.original_name);
  }

  function cancelRename() {
    if (renameSubmitting) return;
    setRenamingId(null);
    setRenameValue("");
  }

  async function handleRenameSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!renamingId) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      alert("O nome não pode ficar vazio.");
      return;
    }
    setRenameSubmitting(true);
    try {
      const res = await fetch(`/api/files/${encodeURIComponent(renamingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ originalName: trimmed }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Erro ao renomear: ${err?.error ?? res.statusText}`);
        return;
      }
      cancelRename();
      await loadFiles();
      onRefresh();
    } catch (err) {
      console.error(err);
      alert("Erro ao renomear arquivo");
    } finally {
      setRenameSubmitting(false);
    }
  }

  function openDeleteModal(file: DbFile) {
    setDeleteTarget(file);
  }

  function closeDeleteModal() {
    if (deletingId) return;
    setDeleteTarget(null);
  }

  async function handleDeleteFile() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeletingId(targetId);
    try {
      const res = await fetch(`/api/files/${encodeURIComponent(targetId)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Erro ao excluir arquivo: ${err?.error ?? res.statusText}`);
        return;
      }
      if (
        lightboxIndex !== null &&
        files[lightboxIndex] &&
        files[lightboxIndex].id === targetId
      ) {
        setLightboxIndex(null);
      }
      setDeleteTarget(null);
      await loadFiles();
      onRefresh();
    } catch (err) {
      console.error(err);
      alert("Erro ao excluir arquivo");
    } finally {
      setDeletingId(null);
    }
  }

  function handleRenameKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      cancelRename();
    }
  }

  if (loading) return <div className="p-4">Carregando...</div>;

  const currentFile =
    lightboxIndex !== null && typeof lightboxIndex === "number"
      ? files[lightboxIndex]
      : null;
  const isRenamingCurrent =
    currentFile && renamingId && renamingId === currentFile.id;

  const content = (
    <>
      {files.length === 0 ? (
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: "repeat(10, minmax(0, 1fr))" }}
        >
          <div
            className="add-photo-tile aspect-square h-24 rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-1 transition-all duration-300 bg-white/10 hover:bg-gradient-to-r hover:from-indigo-500 hover:to-purple-500"
            style={{ borderColor: "var(--glass-brd)" }}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="plus-icon text-white/80" size={30} strokeWidth={1.5} aria-hidden="true" />
            <span className="plus-label text-xs">Adicionar foto</span>
          </div>
        </div>
      ) : (
        <div>
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: "repeat(10, minmax(0, 1fr))" }}
          >
            {files.map((file, idx) => (
              <div
                key={file.id}
                className="group relative aspect-square h-24 rounded-xl overflow-hidden border cursor-pointer"
                style={{ borderColor: "var(--glass-brd)" }}
                onClick={() => setLightboxIndex(idx)}
              >
                <button
                  type="button"
                  className="absolute top-1 right-1 z-20 opacity-0 group-hover:opacity-100 transition rounded-full bg-black/70 text-white/80 hover:text-white hover:bg-black/90 p-1"
                  aria-label="Excluir foto"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDeleteModal(file);
                  }}
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
                {signedUrls[file.id] && (
                  <Image
                    src={signedUrls[file.id]}
                    alt={file.original_name}
                    fill
                    className="object-cover transition-transform duration-200 group-hover:scale-105"
                    sizes="96px"
                    priority={idx < 6}
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-1 px-1.5 py-1 bg-black/70 backdrop-blur-sm text-[10px] text-white/85">
                  <ImageIcon size={12} strokeWidth={1.4} />
                  <span className="truncate flex-1">{file.original_name}</span>
                </div>
              </div>
            ))}
            <div
              className="add-photo-tile aspect-square h-24 rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-1 transition-all duration-300 bg-white/10 hover:bg-gradient-to-r hover:from-indigo-500 hover:to-purple-500"
              style={{ borderColor: "var(--glass-brd)" }}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="plus-icon text-white/80" size={30} strokeWidth={1.5} aria-hidden="true" />
              <span className="plus-label text-xs">Adicionar foto</span>
            </div>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        disabled={uploading}
      />

      {lightboxIndex !== null &&
        typeof lightboxIndex === "number" &&
        files[lightboxIndex] && (
          <div
            className="fixed inset-0 z-[200] flex flex-col bg-black/90 "
            onClick={() => setLightboxIndex(null)}
          >
            {/* Header */}
            <header
              className="flex items-center gap-3 px-4 py-3 bg-black/50"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="text-white hover:text-gray-300 transition p-1 rounded-full bg-white/5"
                onClick={() => setLightboxIndex(null)}
                aria-label="Fechar"
              >
                <X size={22} strokeWidth={1.5} />
              </button>
              <div className="flex items-center gap-2 text-white/80 text-sm flex-1 min-w-0 justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <ImageIcon size={18} strokeWidth={1.5} className="text-white/70" />
                  {isRenamingCurrent && currentFile ? (
                    <form
                      className="flex items-center gap-1 min-w-0"
                      onSubmit={handleRenameSubmit}
                    >
                      <input
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={handleRenameKeyDown}
                        className="bg-black/40 border border-white/20 rounded-md px-2 py-1 text-xs text-white/90 min-w-0"
                        autoFocus
                        disabled={renameSubmitting}
                      />
                      <button
                        type="submit"
                        className="p-1 rounded-md bg-white/10 text-white hover:bg-white/20 disabled:opacity-60"
                        disabled={renameSubmitting}
                      >
                        <Check size={14} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        className="p-1 rounded-md bg-white/5 text-white/80 hover:bg-white/15 disabled:opacity-60"
                        onClick={cancelRename}
                        disabled={renameSubmitting}
                      >
                        <X size={14} strokeWidth={1.5} />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="truncate text-left text-white/80 hover:text-white transition min-w-0"
                      onClick={() => openRename(currentFile ?? null)}
                    >
                      {currentFile?.original_name}
                    </button>
                  )}
                </div>
                <span className="text-xs text-white/60 whitespace-nowrap">
                  {lightboxIndex + 1} / {files.length}
                </span>
              </div>
            </header>

            {/* Conteúdo central */}
            <div
              className="relative flex-1 flex items-center justify-center select-none"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Botão anterior */}
              <button
                className="absolute left-4 top-1/2 -translate-y-1/2 text-white/85 hover:text-white text-3xl p-2 rounded-lg bg-black/30 hover:bg-black/50 transition"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    typeof prev === "number" && prev > 0 ? prev - 1 : prev
                  )
                }
                aria-label="Anterior"
              >
                <ChevronLeft size={26} strokeWidth={1.8} />
              </button>

              {/* Imagem central */}
              {signedUrls[files[lightboxIndex].id] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={signedUrls[files[lightboxIndex].id]}
                  alt={files[lightboxIndex].original_name}
                  className="max-w-[90vw] max-h-[80vh] object-contain rounded-lg shadow-lg"
                />
              )}

              {/* Botão próximo */}
              <button
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/85 hover:text-white text-3xl p-2 rounded-lg bg-black/30 hover:bg-black/50 transition"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    typeof prev === "number" && prev < files.length - 1
                      ? prev + 1
                      : prev
                  )
                }
                aria-label="Próxima"
              >
                <ChevronRight size={26} strokeWidth={1.8} />
              </button>
            </div>
          </div>
        )}
    </>
  );

  const wrapped = bare ? (
    content
  ) : (
    <div
      className="p-4 rounded-xl border"
      style={{
        borderColor: "var(--glass-brd)",
        borderRadius: "var(--radius-2xl)",
      }}
    >
      {content}
    </div>
  );

  return (
    <>
      {wrapped}
      {deleteTarget && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center bg-[#050713]/70 backdrop-blur-md px-4">
          <div className="glass-card w-full max-w-md p-6 border border-white/15 text-center space-y-4">
            <h3 className="text-xl font-semibold">Excluir foto</h3>
            <p className="text-sm text-white/80">
              Deseja excluir <strong>{deleteTarget.original_name}</strong>? Essa ação não pode ser desfeita.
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
                onClick={handleDeleteFile}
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
