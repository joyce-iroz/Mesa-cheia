"use client";

import { useState } from "react";
import { copiar } from "@/lib/copiar";

/** Resumo do dia pronto para colar no WhatsApp. Números do banco; a IA só reescreve, e é conferida. */
export function ResumoDia({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial);
  const [origem, setOrigem] = useState<"fixo" | "modelo">("fixo");
  const [escrevendo, setEscrevendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  async function escrever() {
    setEscrevendo(true);
    setAviso(null);
    try {
      const r = await fetch("/api/resumo", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? "Falha ao escrever");
      setTexto(j.texto);
      setOrigem(j.origem);
      if (j.aviso) setAviso(j.aviso);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "Sem conexão. Tente de novo.");
    } finally {
      setEscrevendo(false);
    }
  }

  async function copiarTexto() {
    setAviso((await copiar(texto)) ? "Copiado. Cole no WhatsApp." : "Não consegui copiar. Selecione e copie à mão.");
  }

  return (
    <div className="resumo-dia">
      <p className="resumo-texto">{texto}</p>
      <div className="kit-acoes">
        <button type="button" className="botao primario" onClick={copiarTexto}>
          Copiar para o WhatsApp
        </button>
        <button type="button" className="botao botao-ia" onClick={escrever} disabled={escrevendo}>
          {escrevendo ? "Escrevendo…" : origem === "modelo" ? "Reescrever com IA" : "Escrever com IA"}
        </button>
        <span className="selo">{origem === "modelo" ? "texto da IA, números conferidos" : "texto fixo"}</span>
      </div>
      {aviso && (
        <p className="legenda" role="status">
          {aviso}
        </p>
      )}
    </div>
  );
}
