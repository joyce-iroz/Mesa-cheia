"use client";

import { useState } from "react";
import { mascararTelefone } from "@/lib/telefone";
import type { ContaDeTeste } from "@/lib/casa";
import type { ComandaView, RespostaAbertura } from "@/lib/comanda";

/**
 * Check-in na mesa pelo QR. No produto, o app do iFood já sabe quem é o cliente; na demo, ele
 * escolhe um cliente de teste (ou digita um número) e a comanda da mesa abre com a oferta garantida.
 */
export function CheckinMesa({
  token,
  mesa,
  escaneamento,
  contas,
}: {
  token: string;
  mesa: number;
  escaneamento: string | null;
  contas: ContaDeTeste[];
}) {
  const [digitado, setDigitado] = useState("");
  const [enviando, setEnviando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ r: RespostaAbertura; telefone: string } | null>(null);
  const [aceite, setAceite] = useState<"pergunta" | "enviando" | "sim" | "nao">("pergunta");

  async function checkin(telefone: string) {
    setEnviando(telefone);
    setErro(null);
    try {
      const r = await fetch(`/api/checkin/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ escaneamento, telefone }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? "Não deu certo. Tente de novo.");
      setFeito({ r: j as RespostaAbertura, telefone });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu certo. Tente de novo.");
    } finally {
      setEnviando(null);
    }
  }

  async function aceitar() {
    if (!feito) return;
    setAceite("enviando");
    try {
      const r = await fetch(`/api/salao/comandas/${feito.r.comanda.id}/consentimento`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ telefone: feito.telefone }),
      });
      const j = (await r.json()) as { comanda?: ComandaView; erro?: string };
      if (!r.ok || !j.comanda) throw new Error(j.erro ?? "Não deu certo.");
      setAceite("sim");
    } catch {
      setAceite("pergunta");
    }
  }

  if (feito) {
    const { comanda: c, consulta } = feito.r;
    const outraMesa = c.mesa !== mesa;
    return (
      <div className="checkin-feito">
        <div className={consulta.tipo === "ativo" ? "checkin-ok" : "casa-ok"}>
          <b>{outraMesa ? `Você já tem uma conta aberta na mesa ${c.mesa}.` : `Check-in feito na mesa ${c.mesa}.`}</b>
          {consulta.tipo === "ativo" ? (
            <span>
              <strong>{consulta.beneficio}</strong> garantido nesta conta. Na hora de pagar, o garçom já vê a oferta na tela.
            </span>
          ) : consulta.tipo === "resgatado" ? (
            <span>Sua oferta desta casa já foi usada. Sua conta está aberta; o garçom fecha pela mesa.</span>
          ) : consulta.motivo === "sem_vaga" ? (
            <span>As vagas da sua oferta acabaram antes de você chegar. Sua conta está aberta mesmo assim.</span>
          ) : (
            <span>
              {c.nome === null
                ? "Mesa aberta. Na hora de pagar, é só pedir a conta ao garçom."
                : "Sem oferta desta casa para você hoje. Sua conta está aberta; o garçom fecha pela mesa."}
            </span>
          )}
        </div>
        {c.nome === null && aceite !== "sim" && aceite !== "nao" && (
          <div className="checkin-aceite">
            <span>Quer receber no iFood os convites desta casa para os horários mais tranquilos?</span>
            <div className="consentimento-botoes">
              <button className="botao-grande primario" onClick={aceitar} disabled={aceite === "enviando"}>
                {aceite === "enviando" ? "Enviando…" : "Quero"}
              </button>
              <button className="botao-grande" onClick={() => setAceite("nao")} disabled={aceite === "enviando"}>
                Agora não
              </button>
            </div>
          </div>
        )}
        {aceite === "sim" && <p className="legenda verde">Pronto: os convites desta casa chegam no seu iFood.</p>}
      </div>
    );
  }

  const digitos = digitado.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "").slice(0, 11);
  // Dois caminhos lado a lado. No app de verdade não há escolha: o iFood já sabe quem é.
  return (
    <div className="checkin">
      {contas.length > 0 && (
        <section className="checkin-bloco">
          <h2>Tenho uma oferta desta casa</h2>
          <p className="legenda">Simula o login no iFood: toque em quem você quer ser.</p>
          <ul className="checkin-contas">
            {contas.map((c) => (
              <li key={c.telefone}>
                <button type="button" className="checkin-conta" onClick={() => checkin(c.telefone)} disabled={!!enviando}>
                  <span>
                    <b>Entrar como {c.nome}</b>
                    <small className="mono">{c.mascarado}</small>
                  </span>
                  <span className="checkin-conta-oferta">{enviando === c.telefone ? "Abrindo a mesa…" : c.oferta ?? "sem oferta"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="checkin-bloco">
        <h2>Primeira vez aqui</h2>
        <form
          className="casa-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (digitos.length === 11) checkin(digitos);
          }}
        >
          <label className="campo">
            Seu celular <small className="legenda">(na demo, use um número inventado)</small>
            <input inputMode="tel" placeholder="(11) 90000-0001" value={digitado} onChange={(e) => setDigitado(e.target.value)} />
            {digitos.length > 0 && <small className="legenda mono">{mascararTelefone(digitos)}</small>}
          </label>
          <button type="submit" className="botao-grande primario" disabled={digitos.length !== 11 || !!enviando}>
            {enviando === digitos ? "Abrindo a mesa…" : "Abrir minha mesa"}
          </button>
        </form>
      </section>
      {erro && <p className="erro">{erro}</p>}
    </div>
  );
}
