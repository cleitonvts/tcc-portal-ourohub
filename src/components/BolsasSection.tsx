"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SignedIn, SignedOut } from "@clerk/nextjs";

interface Bolsa {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export default function BolsasSection() {
  const [bolsas, setBolsas] = useState<Bolsa[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: "", description: "" });
  const [submitting, setSubmitting] = useState(false);
  const [role, setRole] = useState<"admin" | "bolsista" | null>(null);
  const [checkingRole, setCheckingRole] = useState(true);

  useEffect(() => {
    loadBolsas();
    fetchRole();
  }, []);

  useEffect(() => {
    if (!role || role !== "admin") {
      setShowForm(false);
    }
  }, [role]);

  async function fetchRole() {
    try {
      const res = await fetch("/api/me", { credentials: "include" });
      if (!res.ok) return;
      const body = await res.json();
      if (body?.authenticated && body?.user?.role) {
        setRole(body.user.role);
      } else {
        setRole(null);
      }
    } catch (err) {
      setRole(null);
    } finally {
      setCheckingRole(false);
    }
  }

  async function loadBolsas() {
    try {
      const res = await fetch("/api/bolsas/list");
      const body = await res.json();
      if (res.ok) setBolsas(body.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/bolsas/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            alert("Apenas administradores podem criar bolsas.");
            return;
          }
          const error = await res.json().catch(() => ({}));
          alert(`Erro ao criar: ${error.error ?? res.statusText}`);
          return;
        }
      setFormData({ name: "", description: "" });
      setShowForm(false);
      await loadBolsas();
    } catch (err) {
      alert("Erro ao criar bolsa");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="bolsas" className="w-full section" data-reveal>
        <div className="container flex items-center justify-between mb-4" data-reveal>
          <h2 className="headline">Bolsas</h2>
          <SignedIn>
            {checkingRole ? (
              <p className="text-sm text-gray-400">Verificando permissões...</p>
            ) : role === "admin" ? (
              <button
                onClick={() => setShowForm((v) => !v)}
                className="btn btn-white pulse-glow-acc-2 text-sm"
              >
                {showForm ? "Cancelar" : "Adicionar"}
              </button>
            ) : (
              <p className="text-sm text-gray-400">
                Apenas administradores podem criar bolsas.
              </p>
            )}
          </SignedIn>
        </div>

      <SignedOut>
        <div className="container mb-4">
          <p className="sub">Entre para criar e gerenciar bolsas.</p>
        </div>
      </SignedOut>

      {showForm && role === "admin" && (
        <form onSubmit={handleSubmit} className="container mb-6 p-6 glass-card">
          <h3 className="text-lg font-semibold mb-4">Criar Nova Bolsa</h3>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Nome *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border rounded-md"
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Descrição</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border rounded-md"
              rows={3}
            />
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
              <span className="label">{submitting ? "Criando..." : "Criar Bolsa"}</span>
            </button>
          </div>
        </form>
      )}

      <div className="container relative" data-reveal>
        {loading ? (
          <div className="text-gray-500">Carregando...</div>
        ) : bolsas.length === 0 ? (
          <div className="text-gray-500">Nenhuma bolsa criada ainda.</div>
        ) : (
          <div className="cards-grid min-h-[11rem]" role="list" aria-label="Lista de bolsas">
            {bolsas.map((bolsa) => (
              <div
                key={bolsa.id}
                className="card card-fat flex flex-col justify-between"
                role="listitem"
                aria-labelledby={`bolsa-title-${bolsa.id}`}
              >
                <div>
                  <h3 id={`bolsa-title-${bolsa.id}`} className="text-lg font-semibold">{bolsa.name}</h3>
                  {bolsa.description && (
                    <p className="text-sm mt-2 line-clamp-3">
                      {bolsa.description}
                    </p>
                  )}
                </div>
                <div className="flex justify-end">
                  <Link
                    href={`/bolsas/${encodeURIComponent(bolsa.id)}`}
                    className="btn-outline-grad text-sm"
                  >
                    Ver eventos
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
