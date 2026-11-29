import "server-only";
// Interesse de restaurantes vindos da página de diagnóstico. O resultado é recalculado
// aqui a partir das marcações: número enviado pelo navegador não é confiável. Dado do dono
// é contato profissional; guarda o aceite (LGPD) e nada de IP ou dado de cliente.
import { supabaseServidor } from "./supabase/server";
import { PROXIMO_NIVEL, diagnosticar, type EntradaDiagnostico, type Nivel } from "./diagnostico";
import { lerCampoNumero } from "./numero";
import { EntradaInvalidaError } from "./resgate";

const NIVEIS = Object.keys(PROXIMO_NIVEL) as Nivel[];

export function lerEntradaDiagnostico(x: unknown): EntradaDiagnostico {
  const o = (x ?? {}) as Record<string, unknown>;
  const capacidade = lerCampoNumero(o.capacidade);
  const ticketMedio = lerCampoNumero(o.ticketMedio);
  if (!Number.isInteger(capacidade) || capacidade < 1 || capacidade > 2000) throw new EntradaInvalidaError("Informe quantas mesas e lugares o salão tem.");
  if (!(ticketMedio > 0 && ticketMedio < 10_000)) throw new EntradaInvalidaError("Informe quanto uma pessoa gasta, em média.");
  const turnos = (Array.isArray(o.turnos) ? o.turnos.slice(0, 4) : [])
    .map((t) => {
      const r = (t ?? {}) as Record<string, unknown>;
      return { nome: String(r.nome ?? "").slice(0, 20), inicio: lerCampoNumero(r.inicio), fim: lerCampoNumero(r.fim) };
    })
    .filter((t) => t.nome && t.inicio >= 0 && t.fim <= 24 && t.fim > t.inicio);
  const dias = Array.isArray(o.dias) ? [...new Set(o.dias.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [];
  const niveis: Record<string, Nivel> = {};
  for (const [k, v] of Object.entries((o.niveis ?? {}) as Record<string, unknown>))
    if (/^\d-\d$/.test(k) && NIVEIS.includes(v as Nivel)) niveis[k] = v as Nivel;
  return { capacidade, ticketMedio, dias, niveis, turnos };
}

export async function salvarLead(corpo: unknown) {
  const c = (corpo ?? {}) as Record<string, unknown>;
  const nome = String(c.nome ?? "").trim();
  const whatsapp = String(c.whatsapp ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const email = String(c.email ?? "").trim();
  if (nome.length < 2 || nome.length > 100) throw new EntradaInvalidaError("Informe o nome do restaurante.");
  if (!/^\d{10,11}$/.test(whatsapp)) throw new EntradaInvalidaError("Informe o WhatsApp com DDD.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new EntradaInvalidaError("O e-mail parece incompleto.");
  if (c.aceite !== true) throw new EntradaInvalidaError("Marque que aceita ser contatado sobre o Mesa Cheia.");
  const temSalao = c.temSalao !== false;
  const entrada = temSalao ? lerEntradaDiagnostico(c.entrada) : null;
  const resultado = entrada ? diagnosticar(entrada) : null;
  const origem = typeof c.origem === "string" ? c.origem.replace(/[^\w-]/g, "").slice(0, 40) || null : null;
  const { error } = await supabaseServidor()
    .from("leads")
    .insert({
      nome,
      whatsapp,
      email: email || null,
      parceiro_ifood: c.parceiroIfood === true,
      tem_salao: temSalao,
      origem,
      alterou_exemplo: c.alterouExemplo === true,
      consentimento_em: new Date().toISOString(),
      diagnostico: { entrada, resultado },
    });
  if (error) throw error;
  return { ok: true, sugestao: resultado?.sugestao ?? null };
}
