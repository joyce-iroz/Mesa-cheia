import "server-only";
// Comanda aberta pelo celular. O salão digita telefone e mesa uma vez, na chegada; se houver
// oferta, a vaga fica guardada ali (consultarCliente). Na conta, o garçom toca na mesa e o
// desconto sai do mesmo aplicarBeneficio de sempre. Consulta direta ao banco, sem LLM.
import { supabaseServidor } from "./supabase/server";
import { RESTAURANTE_DEMO_ID, agoraNoFuso } from "./dominio";
import { lerCampoNumero } from "./numero";
import { mascararPorFinal } from "./telefone";
import { textoBeneficio, type TipoBeneficio } from "./campanha";
import {
  EntradaInvalidaError,
  aplicarBeneficio,
  clientePorTelefone,
  consultarCliente,
  type RespostaConsulta,
} from "./resgate";

export type ComandaView = {
  id: string;
  mesa: number;
  telefone: string; // mascarado, só os 2 últimos dígitos
  nome: string | null; // null = telefone fora da base
  beneficio: string | null; // "15% de desconto" se a comanda abriu com oferta
  abertaEm: string;
  telefoneNovo: boolean;
  consentimento: boolean;
};

export type ComandaFechada = {
  ok: true;
  novo: boolean;
  mesa: number;
  valorConta: number;
  desconto: number;
  aPagar: number;
};

const COLUNAS =
  "id, mesa, cliente_id, beneficio_id, telefone_final, telefone_novo, consentimento, status, aberta_em, valor_conta, desconto, pessoas, " +
  "clientes(nome), beneficios(campanhas(tipo, valor, limite_por_conta))";

type Linha = {
  id: string;
  mesa: number;
  cliente_id: string | null;
  beneficio_id: string | null;
  telefone_final: string;
  telefone_novo: boolean;
  consentimento: boolean;
  status: "aberta" | "fechada";
  aberta_em: string;
  valor_conta: string | number | null;
  desconto: string | number | null;
  pessoas: number | null;
  clientes: { nome: string } | null;
  beneficios: { campanhas: { tipo: TipoBeneficio; valor: string | number; limite_por_conta: string | number | null } } | null;
};

function ver(l: Linha): ComandaView {
  const c = l.beneficios?.campanhas;
  return {
    id: l.id,
    mesa: l.mesa,
    telefone: mascararPorFinal(l.telefone_final),
    nome: l.telefone_novo ? null : (l.clientes?.nome ?? null),
    beneficio: c ? textoBeneficio(c.tipo, Number(c.valor), c.limite_por_conta === null ? null : Number(c.limite_por_conta)) : null,
    abertaEm: l.aberta_em,
    telefoneNovo: l.telefone_novo,
    consentimento: l.consentimento,
  };
}

function lerMesa(entrada: unknown): number {
  const mesa = Math.round(lerCampoNumero(entrada));
  if (!Number.isInteger(mesa) || mesa < 1 || mesa > 999) throw new EntradaInvalidaError("Informe o número da mesa (1 a 999).");
  return mesa;
}

async function carregar(id: string, restauranteId: string): Promise<Linha | null> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new EntradaInvalidaError("Comanda inválida.");
  const { data, error } = await supabaseServidor()
    .from("comandas")
    .select(COLUNAS)
    .eq("id", id)
    .eq("restaurante_id", restauranteId)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as Linha) ?? null;
}

export async function listarComandasAbertas(restauranteId = RESTAURANTE_DEMO_ID): Promise<ComandaView[]> {
  const { data, error } = await supabaseServidor()
    .from("comandas")
    .select(COLUNAS)
    .eq("restaurante_id", restauranteId)
    .eq("status", "aberta")
    .order("mesa");
  if (error) throw error;
  return ((data ?? []) as unknown as Linha[]).map(ver);
}

export type RespostaAbertura = {
  comanda: ComandaView;
  consulta: RespostaConsulta;
  jaAberta: boolean; // este telefone já tinha comanda aberta: devolve a mesma
};

/**
 * Abre a comanda da mesa para um telefone. Se o cliente tem oferta, a consulta guarda a vaga
 * agora: ele não perde o desconto se as vagas acabarem enquanto come.
 */
export async function abrirComanda(telefone: unknown, mesaEntrada: unknown, restauranteId = RESTAURANTE_DEMO_ID): Promise<RespostaAbertura> {
  const mesa = lerMesa(mesaEntrada);
  const { digitos, cliente } = await clientePorTelefone(String(telefone ?? ""), restauranteId);
  const db = supabaseServidor();

  if (cliente) {
    const { data: aberta, error } = await db
      .from("comandas")
      .select(COLUNAS)
      .eq("restaurante_id", restauranteId)
      .eq("cliente_id", cliente.id)
      .eq("status", "aberta")
      .maybeSingle();
    if (error) throw error;
    if (aberta) return { comanda: ver(aberta as unknown as Linha), consulta: await consultarCliente(cliente, restauranteId), jaAberta: true };
  }

  const { data: ocupada, error: e1 } = await db
    .from("comandas")
    .select("id")
    .eq("restaurante_id", restauranteId)
    .eq("mesa", mesa)
    .eq("status", "aberta")
    .maybeSingle();
  if (e1) throw e1;
  if (ocupada) throw new EntradaInvalidaError(`A mesa ${mesa} já tem comanda aberta. Feche a dela ou escolha outra mesa.`);

  const consulta: RespostaConsulta = cliente ? await consultarCliente(cliente, restauranteId) : { tipo: "nenhum" };
  const { data, error } = await db
    .from("comandas")
    .insert({
      restaurante_id: restauranteId,
      mesa,
      cliente_id: cliente?.id ?? null,
      beneficio_id: consulta.tipo === "ativo" ? consulta.beneficioId : null,
      telefone_final: digitos.slice(-4),
      // Cliente que já está na base aceitou as ofertas antes (é de lá que elas vêm).
      consentimento: !!cliente,
    })
    .select(COLUNAS)
    .single();
  if (error) {
    if (error.code === "23505") throw new EntradaInvalidaError(`A mesa ${mesa} acabou de receber outra comanda. Escolha outra mesa.`);
    throw error;
  }
  return { comanda: ver(data as unknown as Linha), consulta, jaAberta: false };
}

/**
 * Telefone fora da base: o cliente aceitou receber ofertas do iFood Comer Fora. Só então ele
 * entra na base (hash + 4 últimos dígitos, como todo cliente) e passa a valer para campanhas.
 * O telefone vem de novo no corpo do POST: a comanda não o guarda.
 */
export async function registrarConsentimento(
  comandaId: string,
  telefone: unknown,
  restauranteId = RESTAURANTE_DEMO_ID,
): Promise<ComandaView> {
  const linha = await carregar(comandaId, restauranteId);
  if (!linha) throw new EntradaInvalidaError("Comanda não encontrada.");
  const { digitos, hash, cliente } = await clientePorTelefone(String(telefone ?? ""), restauranteId);
  if (digitos.slice(-4) !== linha.telefone_final) throw new EntradaInvalidaError("O telefone não é o desta comanda.");
  if (linha.cliente_id || cliente) return ver(linha); // já está na base: nada a fazer

  const db = supabaseServidor();
  const { data: novo, error } = await db
    .from("clientes")
    .insert({
      restaurante_id: restauranteId,
      telefone_hash: hash,
      telefone_final: digitos.slice(-4),
      nome: `Cliente da mesa ${linha.mesa}`,
      origem: "salao",
      visitas: 0,
      ultima_visita: null,
      pedidos_delivery: 0,
      pedidos_cozinha_regiao: 0,
    })
    .select("id")
    .single();
  if (error) throw error;
  const { error: e2 } = await db
    .from("comandas")
    .update({ cliente_id: (novo as { id: string }).id, consentimento: true, telefone_novo: true })
    .eq("id", linha.id);
  if (e2) throw e2;
  return ver((await carregar(linha.id, restauranteId))!);
}

export type DetalheComanda =
  | { comanda: ComandaView; aberta: true; consulta: RespostaConsulta }
  | { comanda: ComandaView; aberta: false; fechada: ComandaFechada };

/** Na conta: o que a mesa tem. Relê a oferta do cliente no banco (pode ter expirado ou sido usada). */
export async function detalharComanda(comandaId: string, restauranteId = RESTAURANTE_DEMO_ID): Promise<DetalheComanda> {
  const linha = await carregar(comandaId, restauranteId);
  if (!linha) throw new EntradaInvalidaError("Comanda não encontrada.");
  if (linha.status === "fechada") return { comanda: ver(linha), aberta: false, fechada: resumoFechada(linha, false) };
  const consulta: RespostaConsulta =
    linha.cliente_id && linha.clientes
      ? await consultarCliente({ id: linha.cliente_id, nome: linha.clientes.nome }, restauranteId)
      : { tipo: "nenhum" };
  return { comanda: ver(linha), aberta: true, consulta };
}

function resumoFechada(l: Linha, novo: boolean): ComandaFechada {
  const valorConta = Number(l.valor_conta ?? 0);
  const desconto = Number(l.desconto ?? 0);
  return { ok: true, novo, mesa: l.mesa, valorConta, desconto, aPagar: Math.round((valorConta - desconto) * 100) / 100 };
}

/**
 * Fecha a conta da mesa. Com oferta ativa, o desconto sai de aplicarBeneficio (o mesmo
 * cálculo, teto e trava do resgate). Sem oferta, registra a conta e a visita do cliente.
 * Idempotente: comanda já fechada devolve o mesmo fechamento.
 */
export async function fecharComanda(
  comandaId: string,
  valorContaEntrada: unknown,
  pessoasEntrada: unknown,
  semDesconto: boolean,
  restauranteId = RESTAURANTE_DEMO_ID,
): Promise<ComandaFechada | { ok: false; mensagem: string }> {
  const linha = await carregar(comandaId, restauranteId);
  if (!linha) return { ok: false, mensagem: "Comanda não encontrada." };
  if (linha.status === "fechada") return resumoFechada(linha, false);

  const valorConta = Math.round(lerCampoNumero(valorContaEntrada) * 100) / 100;
  if (!Number.isFinite(valorConta) || valorConta <= 0 || valorConta > 100_000)
    throw new EntradaInvalidaError("Informe o valor da conta.");
  const pessoas = Math.round(lerCampoNumero(pessoasEntrada ?? 2));
  if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 20)
    throw new EntradaInvalidaError("Informe quantas pessoas estão na mesa (1 a 20).");

  const db = supabaseServidor();
  let desconto = 0;
  let resgatou = false;
  if (linha.cliente_id && linha.clientes && !semDesconto) {
    const consulta = await consultarCliente({ id: linha.cliente_id, nome: linha.clientes.nome }, restauranteId);
    if (consulta.tipo === "ativo") {
      const r = await aplicarBeneficio(consulta.beneficioId, valorConta, pessoas);
      if (!r.ok) return r;
      desconto = r.desconto;
      resgatou = true;
      if (!linha.beneficio_id) await db.from("comandas").update({ beneficio_id: consulta.beneficioId }).eq("id", linha.id);
    }
  }

  // Só fecha se ainda estava aberta: dois toques em "Fechar" não fecham duas vezes.
  const { data, error } = await db
    .from("comandas")
    .update({ status: "fechada", fechada_em: new Date().toISOString(), valor_conta: valorConta, desconto, pessoas })
    .eq("id", linha.id)
    .eq("status", "aberta")
    .select(COLUNAS)
    .maybeSingle();
  if (error) throw error;
  if (!data) return resumoFechada((await carregar(linha.id, restauranteId))!, false);

  // Sem resgate, a visita do cliente conhecido entra aqui (o resgate já grava a dele).
  if (linha.cliente_id && !resgatou) {
    const agora = agoraNoFuso();
    const { error: ev } = await db
      .from("visitas")
      .insert({ restaurante_id: restauranteId, cliente_id: linha.cliente_id, data: agora.data, hora: agora.hora });
    if (ev) throw ev;
    const { data: cl } = await db.from("clientes").select("visitas").eq("id", linha.cliente_id).single();
    await db
      .from("clientes")
      .update({ visitas: Number((cl as { visitas: number } | null)?.visitas ?? 0) + 1, ultima_visita: agora.data })
      .eq("id", linha.cliente_id);
  }
  return resumoFechada(data as unknown as Linha, true);
}

/** Números do salão para o bloco "Para o iFood": comandas dos últimos 30 dias. */
export async function resumoComandas(desdeIso: string, restauranteId = RESTAURANTE_DEMO_ID) {
  const { data, error } = await supabaseServidor()
    .from("comandas")
    .select("status, beneficio_id, desconto, telefone_novo, consentimento, cliente_id")
    .eq("restaurante_id", restauranteId)
    .gte("aberta_em", desdeIso);
  if (error) throw error;
  const linhas = (data ?? []) as { status: string; beneficio_id: string | null; desconto: string | number | null; telefone_novo: boolean; consentimento: boolean; cliente_id: string | null }[];
  const comOferta = linhas.filter((l) => l.beneficio_id);
  const fechadasComOferta = comOferta.filter((l) => l.status === "fechada");
  return {
    abertas: linhas.length,
    comOferta: comOferta.length,
    fechadasComOferta: fechadasComOferta.length,
    honradas: fechadasComOferta.filter((l) => Number(l.desconto ?? 0) > 0).length,
    telefonesNovos: linhas.filter((l) => l.telefone_novo).length,
    foraDaBase: linhas.filter((l) => l.telefone_novo || !l.cliente_id).length,
  };
}
