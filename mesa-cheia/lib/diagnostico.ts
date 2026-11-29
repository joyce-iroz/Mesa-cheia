// Diagnóstico para restaurante novo (página de captação). O dono diz quantas mesas tem,
// quanto uma pessoa gasta e marca cada turno de cheio a muito vazio; a conta é aritmética
// sobre essas marcações. É estimativa e diz isso: o número real vem do teste. Puro.
import { formatarHora, nomeDiaLongo } from "./dominio";

export type Nivel = "cheio" | "medio" | "fraco" | "vazio";
/** Ocupação média assumida para cada marcação. */
export const OCUPACAO_NIVEL: Record<Nivel, number> = { cheio: 0.9, medio: 0.6, fraco: 0.35, vazio: 0.15 };
export const ROTULO_NIVEL: Record<Nivel, string> = { cheio: "cheio", medio: "médio", fraco: "fraco", vazio: "muito vazio" };
/** Ordem do toque na grade. */
export const PROXIMO_NIVEL: Record<Nivel, Nivel> = { medio: "fraco", fraco: "vazio", vazio: "cheio", cheio: "medio" };

export type Turno = { nome: string; inicio: number; fim: number };

export type EntradaDiagnostico = {
  capacidade: number; // lugares = mesas × pessoas por mesa
  ticketMedio: number; // R$ por pessoa, no salão
  turnos: Turno[];
  dias: number[]; // 0 = domingo
  niveis: Record<string, Nivel>; // chave `${dia}-${turnoIndex}`
};

export type ResultadoDiagnostico = {
  celulas: { dia: number; turno: number; ocupacao: number; vazias: number }[];
  vaziasMes: number; // cadeiras-hora vazias por mês (fica no registro, não na tela)
  piores: { rotulo: string; vaziasPct: number }[];
  turnosFracos: number; // turnos por semana marcados como fraco ou muito vazio
  clientesMin: number; // clientes a mais por mês, faixa baixa
  clientesMax: number;
  liquidoMin: number; // R$ a mais por mês, já tirando o desconto de referência
  liquidoMax: number;
  sugestao: string | null; // a primeira campanha, pronta para o dono aprovar
};

export const SEMANAS_MES = 4.3;
/** Ocupação dos lugares vazios nos turnos fracos: a faixa da estimativa. */
export const RECUPERACAO_MIN = 0.03;
export const RECUPERACAO_MAX = 0.07;
/** Meta do painel do dono (o meio da faixa). */
export const META_RECUPERACAO = 0.05;
export const PERMANENCIA_H = 1.5;
/** Desconto de referência da conta (15%, como a primeira campanha sugerida). */
export const DESCONTO_REFERENCIA = 0.15;

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function diagnosticar(e: EntradaDiagnostico): ResultadoDiagnostico {
  const celulas: ResultadoDiagnostico["celulas"] = [];
  for (const dia of e.dias)
    e.turnos.forEach((t, i) => {
      const nivel = e.niveis[`${dia}-${i}`] ?? "medio";
      const ocupacao = OCUPACAO_NIVEL[nivel];
      const horas = Math.max(0, t.fim - t.inicio);
      celulas.push({ dia, turno: i, ocupacao, vazias: Math.round(e.capacidade * (1 - ocupacao) * horas) });
    });
  const fracos = celulas.filter((c) => c.ocupacao <= OCUPACAO_NIVEL.fraco);
  const vaziasFracasMes = fracos.reduce((a, c) => a + c.vazias, 0) * SEMANAS_MES;
  // Cadeira-hora recuperada ÷ 1h30 de mesa = uma pessoa a mais.
  const clientes = (taxa: number) => Math.round((vaziasFracasMes * taxa) / PERMANENCIA_H);
  const liquido = (n: number) => Math.round((n * e.ticketMedio * (1 - DESCONTO_REFERENCIA)) / 10) * 10;
  const clientesMin = clientes(RECUPERACAO_MIN);
  const clientesMax = clientes(RECUPERACAO_MAX);
  const ordenadas = [...celulas].sort((a, b) => a.ocupacao - b.ocupacao || b.vazias - a.vazias);
  const pior = ordenadas[0];
  return {
    celulas,
    vaziasMes: Math.round(celulas.reduce((a, c) => a + c.vazias, 0) * SEMANAS_MES),
    piores: ordenadas
      .filter((c) => c.ocupacao <= OCUPACAO_NIVEL.fraco)
      .slice(0, 3)
      .map((c) => ({ rotulo: `${nomeDiaLongo(c.dia)}, ${e.turnos[c.turno].nome.toLowerCase()}`, vaziasPct: Math.round((1 - c.ocupacao) * 100) })),
    turnosFracos: fracos.length,
    clientesMin,
    clientesMax,
    liquidoMin: liquido(clientesMin),
    liquidoMax: liquido(clientesMax),
    sugestao:
      pior && pior.ocupacao <= OCUPACAO_NIVEL.fraco
        ? `${maiuscula(nomeDiaLongo(pior.dia))}, ${e.turnos[pior.turno].nome.toLowerCase()} (${formatarHora(e.turnos[pior.turno].inicio)} às ${formatarHora(e.turnos[pior.turno].fim)}): ` +
          `oferta para quem pede o seu delivery e nunca veio ao salão, 15% de desconto até R$ 30 por conta, com teto de R$ 300 no mês.`
        : null,
  };
}

/** Turnos que a página abre preenchidos; o dono liga, desliga e ajusta os horários. */
export const TURNOS_DIAGNOSTICO: Turno[] = [
  { nome: "Almoço", inicio: 11, fim: 15 },
  { nome: "Jantar", inicio: 18, fim: 23 },
];

/** O exemplo que a página abre preenchido: 16 mesas de 4 lugares, R$ 78 por pessoa. */
export const EXEMPLO_DIAGNOSTICO: EntradaDiagnostico & { mesas: number; porMesa: number } = {
  mesas: 16,
  porMesa: 4,
  capacidade: 64,
  ticketMedio: 78,
  turnos: TURNOS_DIAGNOSTICO,
  dias: [2, 3, 4, 5, 6, 0],
  niveis: {
    "2-0": "fraco", "2-1": "vazio", "3-0": "medio", "3-1": "fraco", "4-0": "medio", "4-1": "medio",
    "5-0": "medio", "5-1": "cheio", "6-0": "cheio", "6-1": "cheio", "0-0": "cheio", "0-1": "medio",
  },
};
