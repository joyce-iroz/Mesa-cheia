"use client";

import { useState } from "react";
import { mascararTelefone } from "@/lib/telefone";

/** Página da casa (QR da mesa): seguir a casa com o celular e aceite explícito. */
export function SeguirCasa({ token, escaneamento, restaurante }: { token: string; escaneamento: string | null; restaurante: string }) {
  const [telefone, setTelefone] = useState("");
  const [aceite, setAceite] = useState(false);
  const [estado, setEstado] = useState<"livre" | "enviando" | "feito">("livre");
  const [jaSeguia, setJaSeguia] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const digitos = telefone.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "").slice(0, 11);
  const pode = digitos.length === 11 && aceite && estado === "livre";

  async function seguir(e: React.FormEvent) {
    e.preventDefault();
    if (!pode) return;
    setEstado("enviando");
    setErro(null);
    try {
      const r = await fetch(`/api/casa/${token}/seguir`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ escaneamento, telefone: digitos, aceite }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.erro ?? "Não deu certo. Tente de novo.");
      setJaSeguia(!!j.jaSeguia);
      setEstado("feito");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não deu certo. Tente de novo.");
      setEstado("livre");
    }
  }

  if (estado === "feito")
    return (
      <div className="casa-ok">
        <b>{jaSeguia ? "Você já segue esta casa." : "Pronto, você segue esta casa."}</b>
        <span>Os convites de {restaurante} chegam no seu iFood, na aba Comer Fora.</span>
      </div>
    );

  return (
    <form className="casa-form" onSubmit={seguir}>
      <label className="campo">
        Seu celular
        <input
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="(11) 98765-4321"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
        />
        {digitos.length > 0 && <small className="legenda mono">{mascararTelefone(digitos)}</small>}
      </label>
      <label className="casa-aceite">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
        <span>Aceito receber os convites desta casa no iFood Comer Fora. Posso cancelar quando quiser.</span>
      </label>
      {erro && <p className="erro">{erro}</p>}
      <button type="submit" className="botao-grande primario" disabled={!pode}>
        {estado === "enviando" ? "Enviando…" : "Seguir a casa"}
      </button>
    </form>
  );
}
