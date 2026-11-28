import "server-only";
// QR da mesa: check-in pelo iFood. O display impresso leva à tela de check-in da mesa (no produto,
// dentro do app do iFood, com o cliente logado). O check-in abre a comanda da mesa com a oferta
// garantida, sem o garçom digitar nada. O QR não cria desconto: só leva a oferta que o cliente já tem.
import { supabaseServidor } from "./supabase/server";
import { RESTAURANTE_DEMO_ID, agoraNoFuso, hojeNoFuso } from "./dominio";
import { tokenDaMesa } from "./hash";
import { mascararTelefone } from "./telefone";
import { EntradaInvalidaError } from "./resgate";
import { abrirComanda, type RespostaAbertura } from "./comanda";
import { gerarClientesCompletos } from "./seed";
import { textoBeneficio, type TipoBeneficio } from "./campanha";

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

/** Grava o escaneamento (só mesa e hora). Devolve o id, que a página de check-in usa para marcar qual escaneamento virou comanda. */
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

/**
 * Check-in pelo QR da mesa: no produto, o app do iFood já sabe quem é o cliente (está logado);
 * na demo, o telefone faz o papel da conta. Abre a comanda da mesa do QR pela mesma abrirComanda
 * do salão: oferta, vaga e teto passam pelas regras de sempre. O garçom não digita nada.
 */
export async function fazerCheckin(
  token: string,
  escaneamentoId: unknown,
  telefone: unknown,
  restauranteId = RESTAURANTE_DEMO_ID,
): Promise<RespostaAbertura> {
  const mesa = mesaDoToken(token, restauranteId);
  if (mesa === null) throw new EntradaInvalidaError("Este código não é de uma mesa desta casa.");
  const r = await abrirComanda(telefone, mesa, "qr", restauranteId);

  // Marca o escaneamento que trouxe a pessoa, se ele for desta mesa e ainda não tiver check-in.
  if (typeof escaneamentoId === "string" && /^[0-9a-f-]{36}$/i.test(escaneamentoId)) {
    const { error } = await supabaseServidor()
      .from("escaneamentos")
      .update({ checkin_em: new Date().toISOString(), comanda_id: r.comanda.id })
      .eq("id", escaneamentoId)
      .eq("restaurante_id", restauranteId)
      .eq("mesa", mesa)
      .is("checkin_em", null);
    if (error) throw error;
  }
  return r;
}

export type ContaDeTeste = { nome: string; telefone: string; mascarado: string; oferta: string | null; token: string };

/**
 * Demo: quem escaneia não tem conta do iFood logada aqui. A página oferece clientes de teste
 * (telefones regenerados do seed, nunca gravados em claro), de preferência com oferta ativa
 * e sem comanda aberta, para a banca não digitar dado pessoal nenhum.
 */
export async function contasDeTeste(limite = 4, restauranteId = RESTAURANTE_DEMO_ID): Promise<ContaDeTeste[]> {
  const db = supabaseServidor();
  const agora = new Date().toISOString();
  const [{ data: bs, error }, { data: abertas, error: e2 }] = await Promise.all([
    db
      .from("beneficios")
      .select("cliente_id, criado_em, token, clientes!inner(nome, telefone_hash, restaurante_id), campanhas!inner(tipo, valor, limite_por_conta, status)")
      .eq("status", "emitido")
      .eq("clientes.restaurante_id", restauranteId)
      .eq("campanhas.status", "ativa")
      .gt("valido_ate", agora)
      .order("criado_em", { ascending: false })
      .order("id")
      .limit(200),
    db.from("comandas").select("cliente_id").eq("restaurante_id", restauranteId).eq("status", "aberta"),
  ]);
  if (error) throw error;
  if (e2) throw e2;
  const ocupados = new Set((abertas ?? []).map((c) => (c as { cliente_id: string | null }).cliente_id));
  const telefonePorHash = new Map(gerarClientesCompletos(hojeNoFuso()).map((g) => [g.linha.telefone_hash, g.telefone]));
  const vistos = new Set<string>();
  const contas: ContaDeTeste[] = [];
  for (const b of (bs ?? []) as unknown as {
    cliente_id: string;
    token: string;
    clientes: { nome: string; telefone_hash: string };
    campanhas: { tipo: TipoBeneficio; valor: string | number; limite_por_conta: string | number | null };
  }[]) {
    if (vistos.has(b.cliente_id) || ocupados.has(b.cliente_id)) continue;
    const tel = telefonePorHash.get(b.clientes.telefone_hash);
    if (!tel) continue; // cliente da região: anônimo para o restaurante, sem telefone de teste
    vistos.add(b.cliente_id);
    const d = tel.replace(/\D/g, "").slice(-11);
    const c = b.campanhas;
    contas.push({
      nome: b.clientes.nome.split(/\s+/)[0],
      telefone: d,
      mascarado: mascararTelefone(d),
      oferta: textoBeneficio(c.tipo, Number(c.valor), c.limite_por_conta === null ? null : Number(c.limite_por_conta)),
      token: b.token,
    });
    if (contas.length === limite) break;
  }
  return contas;
}

export type SalaoQr = {
  porMesa: { mesa: number; escaneamentos: number; checkins: number }[];
  escaneamentos: number;
  checkins: number;
  comOferta: number; // check-ins que abriram a comanda com oferta garantida
};

/** Escaneamentos e check-ins, por mesa, desde a data. */
export async function resumoQr(desdeIso: string, restauranteId = RESTAURANTE_DEMO_ID): Promise<SalaoQr> {
  const { data, error } = await supabaseServidor()
    .from("escaneamentos")
    .select("mesa, checkin_em, comandas(beneficio_id)")
    .eq("restaurante_id", restauranteId)
    .gte("criado_em", desdeIso);
  if (error) throw error;
  const linhas = (data ?? []) as unknown as { mesa: number; checkin_em: string | null; comandas: { beneficio_id: string | null } | null }[];
  const mapa = new Map<number, { mesa: number; escaneamentos: number; checkins: number }>();
  for (const l of linhas) {
    const m = mapa.get(l.mesa) ?? { mesa: l.mesa, escaneamentos: 0, checkins: 0 };
    m.escaneamentos++;
    if (l.checkin_em) m.checkins++;
    mapa.set(l.mesa, m);
  }
  return {
    porMesa: [...mapa.values()].sort((a, b) => b.escaneamentos - a.escaneamentos || a.mesa - b.mesa),
    escaneamentos: linhas.length,
    checkins: linhas.filter((l) => l.checkin_em).length,
    comOferta: linhas.filter((l) => l.checkin_em && l.comandas?.beneficio_id).length,
  };
}
