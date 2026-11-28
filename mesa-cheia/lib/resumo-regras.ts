// Resumo do dia para o dono, pronto para o WhatsApp. Puro: os números chegam prontos do banco;
// o texto fixo e a conferência do texto da IA ficam aqui.
import { formatarMoeda } from "./dominio";
import { lerNumeroBR } from "./numero";
import { FRASES_GENERICAS } from "./kit-regras";

export type FatosDoDia = {
  restaurante: string;
  ate: { hora: number; minuto: number }; // "hoje até 21h40"
  comandasAbertas: number;
  comandasFechadas: number;
  somaContas: number; // R$, comandas fechadas
  cuponsHonrados: number;
  descontoDado: number; // R$
  novosDelivery: number; // clientes do delivery na primeira visita com oferta
  novosRegiao: number; // clientes da região (outros restaurantes) que vieram
  telefonesNovos: number; // telefones fora da base que aceitaram entrar
  escaneamentos: number;
  checkins: number; // comandas abertas pelo check-in do QR da mesa
};

const n = (v: number) => String(v);
const hora = (f: FatosDoDia) => `${f.ate.hora}h${String(f.ate.minuto).padStart(2, "0")}`;

/** Texto fixo do resumo. É o que aparece sem IA e o que volta se a IA errar. */
export function resumoTemplate(f: FatosDoDia): string {
  const novos = f.novosDelivery + f.novosRegiao;
  const linhas = [
    `${f.restaurante} · hoje até ${hora(f)}`,
    `• ${n(f.comandasAbertas)} comandas abertas pelo celular, ${n(f.comandasFechadas)} fechadas: ${formatarMoeda(f.somaContas)} em contas.`,
    `• ${n(f.cuponsHonrados)} cupons do Comer Fora honrados na conta, ${formatarMoeda(f.descontoDado)} de desconto.`,
    `• ${n(novos)} clientes novos do iFood no salão (${n(f.novosDelivery)} do delivery, ${n(f.novosRegiao)} da região).`,
    `• QR das mesas: ${n(f.escaneamentos)} escaneamentos, ${n(f.checkins)} check-ins sem o garçom digitar nada. ${n(f.telefonesNovos)} telefones novos na base.`,
  ];
  return linhas.join("\n");
}

/** Todos os números que o texto pode citar: os fatos, a hora e os valores em R$ como aparecem. */
export function numerosDosFatos(f: FatosDoDia): number[] {
  return [
    f.ate.hora,
    f.ate.minuto,
    f.comandasAbertas,
    f.comandasFechadas,
    f.somaContas,
    f.cuponsHonrados,
    f.descontoDado,
    f.novosDelivery,
    f.novosRegiao,
    f.novosDelivery + f.novosRegiao,
    f.telefonesNovos,
    f.escaneamentos,
    f.checkins,
  ];
}

const MAX_CARACTERES = 700;

/**
 * Confere o texto que a IA escreveu: só números que estão nos fatos (o dono decide com base
 * nisso), tamanho de mensagem de WhatsApp e nada de frase de propaganda. Devolve os erros.
 */
export function conferirResumo(texto: string, f: FatosDoDia): string[] {
  const erros: string[] = [];
  const t = texto.trim();
  if (!t) return ["o resumo veio vazio"];
  if (t.length > MAX_CARACTERES) erros.push(`o resumo tem ${t.length} caracteres; o máximo é ${MAX_CARACTERES}`);
  if (/\{[^}]*\}/.test(t)) erros.push("o resumo tem um marcador entre chaves");
  const baixo = t.toLowerCase();
  for (const g of FRASES_GENERICAS) if (baixo.includes(g)) erros.push(`o resumo usa a frase de propaganda "${g}"`);
  const permitidos = numerosDosFatos(f);
  const citados = [...t.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)].map((m) => lerNumeroBR(m[0]));
  const inventados = citados.filter((x) => Number.isFinite(x) && !permitidos.some((p) => Math.abs(p - x) < 0.005));
  if (inventados.length) erros.push(`o resumo cita ${inventados.join(", ")}, que não está nos números do dia`);
  if (citados.length < 3) erros.push("o resumo precisa citar os números do dia (comandas, contas, clientes novos)");
  return erros;
}
