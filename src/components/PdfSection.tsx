"use client";

import { useState, useEffect, useRef } from "react";
import { FilePlus2, Trash2 } from "lucide-react";
import { supabaseClient } from "@/lib/supabaseClient";
import { File } from "@/types";

interface PdfSectionProps {
  eventId: string;
  onRefresh: () => void;
}

export default function PdfSection({ eventId, onRefresh }: PdfSectionProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<File | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    loadFiles();
  }, [eventId]);

  async function loadFiles() {
    const { data, error } = await supabaseClient
      .from("files")
      .select("*")
      .eq("event_id", eventId)
      .eq("kind", "pdf")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setFiles(data);
      // Load signed URLs via server (service role)
      const urls: Record<string, string> = {};
      for (const file of data) {
        try {
          const res = await fetch("/api/storage/signed-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: file.storage_path, expiresIn: 600 }),
          });
          if (res.ok) {
            const j = await res.json();
            if (j.signedUrl) urls[file.id] = j.signedUrl;
          }
        } catch {}
      }
      setSignedUrls(urls);
    }
    setLoading(false);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate MIME type
    if (file.type !== "application/pdf") {
      alert("Apenas PDFs são permitidos");
      return;
    }

    // Validate size
    if (file.size > 10 * 1024 * 1024) {
      alert("Arquivo muito grande. Máximo: 10MB");
      return;
    }

    setUploading(true);

    try {
      // Upload file directly (no client auth required)
      const formData = new FormData();
      formData.append("file", file);
      formData.append("eventId", eventId);
      formData.append("kind", "pdf");

      const res = await fetch("/api/uploads/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const error = await res.json();
        alert(`Erro: ${error.error}`);
        return;
      }

      const { id, path } = await res.json();

      // Register file (server will set created_by via DEFAULT_OWNER_USER_ID if needed)
      const registerRes = await fetch("/api/files/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          eventId,
          kind: "pdf",
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          storagePath: path,
          // createdBy intentionally omitted
        }),
      });

      if (!registerRes.ok) {
        const error = await registerRes.json();
        alert(`Erro: ${error.error}`);
        return;
      }

      await loadFiles();
      onRefresh();
    } catch (err) {
      alert("Erro ao fazer upload");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  if (loading) {
    return <div className="p-4">Carregando...</div>;
  }

  function openDeleteModal(file: File) {
    setDeleteTarget(file);
  }

  function closeDeleteModal() {
    if (deletingId) return;
    setDeleteTarget(null);
  }

  async function handleDeleteFile() {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      const res = await fetch(`/api/files/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(`Erro ao excluir arquivo: ${err?.error ?? res.statusText}`);
        return;
      }
      setDeleteTarget(null);
      await loadFiles();
      onRefresh();
    } catch (err) {
      alert("Erro ao excluir arquivo");
    } finally {
      setDeletingId(null);
    }
  }

  const gridStyle = { gridTemplateColumns: "repeat(10, minmax(0, 1fr))" };

  const content = (
    <>
      {files.length === 0 ? (
        <div className="grid gap-1.5" style={gridStyle}>
          <div
            className="add-photo-tile aspect-square h-24 rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-1 transition-all duration-300 bg-white/10 hover:bg-gradient-to-r hover:from-indigo-500 hover:to-purple-500"
            style={{ borderColor: "var(--glass-brd)" }}
            onClick={() => fileInputRef.current?.click()}
          >
            <FilePlus2 className="plus-icon" size={30} strokeWidth={1.5} aria-hidden="true" />
            <span className="plus-label text-xs">Adicionar PDF</span>
          </div>
        </div>
      ) : (
        <div>
          <div className="grid gap-1.5" style={gridStyle}>
            {files.map((file) => (
              <div
                key={file.id}
                className="group relative aspect-square h-24 rounded-xl border overflow-hidden cursor-pointer flex flex-col items-center justify-center gap-2 text-center px-2"
                style={{ borderColor: "var(--glass-brd)", background: "rgba(255,255,255,0.03)" }}
                onClick={() => {
                  const url = signedUrls[file.id];
                  if (url) window.open(url, "_blank");
                }}
              >
                <button
                  type="button"
                  className="absolute top-1 right-1 z-20 opacity-0 group-hover:opacity-100 transition rounded-full bg-black/60 text-white/80 hover:text-white hover:bg-black/90 p-1"
                  aria-label="Excluir arquivo"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDeleteModal(file);
                  }}
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
                <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center text-white/80 text-xl group-hover:scale-105 transition">
                  <FilePlus2 size={26} strokeWidth={1.4} className="text-white/80" />
                </div>
                <p className="text-xs text-white/80 line-clamp-2 w-full">
                  {file.original_name}
                </p>
              </div>
            ))}
            <div
              className="add-photo-tile aspect-square h-24 rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-1 transition-all duration-300 bg-white/10 hover:bg-gradient-to-r hover:from-indigo-500 hover:to-purple-500"
              style={{ borderColor: "var(--glass-brd)" }}
              onClick={() => fileInputRef.current?.click()}
            >
              <FilePlus2 className="plus-icon" size={30} strokeWidth={1.5} aria-hidden="true" />
              <span className="plus-label text-xs">
                {uploading ? "Enviando..." : "Adicionar PDF"}
              </span>
            </div>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        onChange={handleFileSelect}
        className="hidden"
        disabled={uploading}
      />
    </>
  );

  return (
    <>
      {content}
      {deleteTarget && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[#050713]/70 backdrop-blur-md px-4">
          <div className="glass-card w-full max-w-md p-6 border border-white/15 text-center space-y-4">
            <h3 className="text-xl font-semibold">Excluir arquivo</h3>
            <p className="text-sm text-white/80">
              Deseja excluir <strong>{deleteTarget.original_name}</strong>?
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



