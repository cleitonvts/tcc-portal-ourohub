"use client";

import { useState, useEffect } from "react";
// import { useRouter } from "next/navigation";
import Link from "next/link";

interface Bolsa {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export default function AdminBolsasPage() {
  const [bolsas, setBolsas] = useState<Bolsa[]>([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Carrega via API (service role) para listar todas
    loadBolsas();
  }, []);

  async function loadBolsas() {
    try {
      const res = await fetch("/api/bolsas/list");
      const body = await res.json();
      if (res.ok) {
        setBolsas(body.data ?? []);
      }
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
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const error = await res.json();
        alert(`Erro: ${error.error}`);
        return;
      }

      setFormData({ name: "", description: "" });
      await loadBolsas();
    } catch (err) {
      alert("Erro ao criar bolsa");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="p-8">Carregando...</div>;
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Gerenciar Bolsas</h1>

      <form
        onSubmit={handleSubmit}
        className="mb-8 p-6 bg-white rounded-lg shadow"
      >
        <h2 className="text-xl font-semibold mb-4">Criar Nova Bolsa</h2>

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
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
            className="w-full px-3 py-2 border rounded-md"
            rows={3}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          {submitting ? "Criando..." : "Criar Bolsa"}
        </button>
      </form>

      <div>
        <h2 className="text-2xl font-semibold mb-4">Bolsas Existentes</h2>
        <div className="space-y-4">
          {bolsas.length === 0 ? (
            <p className="text-gray-500">Nenhuma bolsa criada ainda.</p>
          ) : (
            bolsas.map((bolsa) => (
              <div key={bolsa.id} className="p-4 bg-white rounded-lg shadow">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-lg font-semibold">{bolsa.name}</h3>
                    {bolsa.description && (
                      <p className="text-gray-600 text-sm mt-1">
                        {bolsa.description}
                      </p>
                    )}
                  </div>
                  <Link
                    href={`/bolsas/${encodeURIComponent(bolsa.id)}`}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
                  >
                    Ver Eventos
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
