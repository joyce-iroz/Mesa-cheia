import "server-only";
// QR da mesa: o display impresso leva à página da casa no iFood Comer Fora. Quem escaneia pode
// seguir a casa (com aceite) e vira cliente, alvo dos próximos convites para os horários vazios.
// O QR não dá desconto na hora: quem escaneia já está sentado, e desconto aqui só canibalizaria.
import { supabaseServidor } from "./supabase/server";
import { RESTAURANTE_DEMO_ID, agoraNoFuso } from "./dominio";
import { hashTelefone, tokenDaMesa } from "./hash";
import { normalizarTelefone } from "./telefone";
import { EntradaInvalidaError } from "./resgate";

const MAX_MESAS = 999;

/** Mesa do token (o token é fixo por mesa). Null se não for de nenhuma mesa da casa. */
export function mesaDoToken(token: string, restauranteId = RESTAURANTE_DEMO_ID): number | null {
  if (!/^[0-9a-f]{24}$/.test(token)) return null;
  for (let m = 1; m <= MAX_MESAS; m++) if (tokenDaMesa(restauranteId, m) === token) return m;
  return null;
}

/**
 * Prévia de link (WhatsApp, redes, buscadores) e prefetch do navegador não são gente
 * escaneando: não contam, senão o número da mesa infla sozinho.
 */
export function ehVisitaDeVerdade(h: Headers): boolean {
  const ua = (h.get("user-agent") ?? "").toLowerCase();
  if (!ua) return false;
  if (/bot|crawler|spider|preview|whatsapp|facebookexternalhit|telegram|slack|discord|twitter|skype|linkedin/.test(ua)) return false;
  const finalidade = `${h.get("purpose") ?? ""} ${h.get("sec-purpose") ?? ""} ${h.get("x-purpose") ?? ""}`.toLowerCase();
  return !finalidade.includes("prefetch") && !finalidade.includes("preview");
}

/** Grava o escaneamento (só mesa e hora). Devolve o id, que a página usa se a pessoa seguir a casa. */
export async function registrarEscaneamento(mesa: number, restauranteId = RESTAURANTE_DEMO_ID): Promise<string> {
  const { data, error } = await supabaseServidor()
    .from("escaneamentos")
    .insert({ restaurante_id: restauranteId, mesa })
    .select("id")
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}

/** Uma visita por cliente por dia: quem segue a casa e depois fecha a comanda não conta duas vezes. */
export async function registrarVisitaDoDia(clienteId: string, restauranteId = RESTAURANTE_DEMO_ID) {
  const db = supabaseServidor();
  const agora = agoraNoFuso();
  const { data: ja, error: e0 } = await db.from("visitas").select("id").eq("cliente_id", clienteId).eq("data", agora.data).limit(1);
  if (e0) throw e0;
  if (ja?.length) return;
  const { error } = await db.from("visitas").insert({ restaurante_id: restauranteId, cliente_id: clienteId, data: agora.data, hora: agora.hora });
  if (error) throw error;
  const { data: cl } = await db.from("clientes").select("visitas").eq("id", clienteId).single();
  const { error: e2 } = await db
    .from("clientes")
    .update({ visitas: Number((cl as { visitas: number } | null)?.visitas ?? 0) + 1, ultima_visita: agora.data })
    .eq("id", clienteId);
  if (e2) throw e2;
}

export type ResultadoSeguir = { ok: true; jaSeguia: boolean };

/**
 * A pessoa na mesa quer receber os convites da casa. Só com aceite explícito. Telefone vira
 * hash (nunca em claro); se já era cliente, nada muda além de marcar o escaneamento.
 * A visita de hoje entra: ela está sentada aqui agora.
 */
export async function seguirCasa(
  token: string,
  escaneamentoId: unknown,
  telefone: unknown,
  aceite: unknown,
  restauranteId = RESTAURANTE_DEMO_ID,
): Promise<ResultadoSeguir> {
  const mesa = mesaDoToken(token, restauranteId);
  if (mesa === null) throw new EntradaInvalidaError("Este código não é de uma mesa desta casa.");
  if (aceite !== true) throw new EntradaInvalidaError("Marque que aceita receber os convites desta casa.");
  const digitos = normalizarTelefone(String(telefone ?? ""));
  if (!/^55\d{11}$/.test(digitos)) throw new EntradaInvalidaError("Digite DDD e número, 11 dígitos.");

  const db = supabaseServidor();
  const hash = hashTelefone(digitos);
  const { data: existente, error } = await db
    .from("clientes")
    .select("id")
    .eq("restaurante_id", restauranteId)
    .eq("telefone_hash", hash)
    .maybeSingle();
  if (error) throw error;

  let clienteId = (existente as { id: string } | null)?.id ?? null;
  if (!clienteId) {
    const { data: novo, error: e1 } = await db
      .from("clientes")
      .insert({
        restaurante_id: restauranteId,
        telefone_hash: hash,
        telefone_final: digitos.slice(-4),
        nome: `Cliente da mesa ${mesa} (QR)`,
        origem: "salao",
        visitas: 0,
        ultima_visita: null,
        pedidos_delivery: 0,
        pedidos_cozinha_regiao: 0,
      })
      .select("id")
      .single();
    if (e1) {
      // Dois toques ao mesmo tempo: o segundo encontra o cliente que o primeiro criou.
      if (e1.code !== "23505") throw e1;
      const { data: outro } = await db.from("clientes").select("id").eq("restaurante_id", restauranteId).eq("telefone_hash", hash).single();
      clienteId = (outro as { id: string }).id;
    } else clienteId = (novo as { id: string }).id;
  }
  await registrarVisitaDoDia(clienteId, restauranteId);

  // Marca o escaneamento que trouxe a pessoa, se ele for desta mesa e ainda não tiver dono.
  if (typeof escaneamentoId === "string" && /^[0-9a-f-]{36}$/i.test(escaneamentoId)) {
    const { error: e3 } = await db
      .from("escaneamentos")
      .update({ seguiu_em: new Date().toISOString(), cliente_id: clienteId })
      .eq("id", escaneamentoId)
      .eq("restaurante_id", restauranteId)
      .eq("mesa", mesa)
      .is("seguiu_em", null);
    if (e3) throw e3;
  }
  return { ok: true, jaSeguia: !!existente };
}

export type SalaoQr = {
  porMesa: { mesa: number; escaneamentos: number; seguiram: number }[];
  escaneamentos: number;
  seguiram: number;
  clientesNovos: number; // seguiram e não estavam na base antes
};

/** Escaneamentos e quem seguiu a casa, por mesa, desde a data. */
export async function resumoQr(desdeIso: string, restauranteId = RESTAURANTE_DEMO_ID): Promise<SalaoQr> {
  const { data, error } = await supabaseServidor()
    .from("escaneamentos")
    .select("mesa, seguiu_em, clientes(nome)")
    .eq("restaurante_id", restauranteId)
    .gte("criado_em", desdeIso);
  if (error) throw error;
  const linhas = (data ?? []) as unknown as { mesa: number; seguiu_em: string | null; clientes: { nome: string } | null }[];
  const mapa = new Map<number, { mesa: number; escaneamentos: number; seguiram: number }>();
  for (const l of linhas) {
    const m = mapa.get(l.mesa) ?? { mesa: l.mesa, escaneamentos: 0, seguiram: 0 };
    m.escaneamentos++;
    if (l.seguiu_em) m.seguiram++;
    mapa.set(l.mesa, m);
  }
  return {
    porMesa: [...mapa.values()].sort((a, b) => b.escaneamentos - a.escaneamentos || a.mesa - b.mesa),
    escaneamentos: linhas.length,
    seguiram: linhas.filter((l) => l.seguiu_em).length,
    clientesNovos: linhas.filter((l) => l.seguiu_em && l.clientes?.nome.endsWith("(QR)")).length,
  };
}
