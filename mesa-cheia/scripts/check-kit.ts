// npm run test:kit — regras puras do kit, da cola, do resumo e do token da mesa, sem banco.
import { DISPLAY_FIXO, entradaKit, kitTemplate, recadoDoTurno, segundosDeFala, validarKit } from "../lib/kit-regras";
import { colaDeRegras } from "../lib/cola";
import { conferirResumo, resumoTemplate, type FatosDoDia } from "../lib/resumo-regras";
import { tokenDaMesa } from "../lib/hash";
import { SEGMENTOS } from "../lib/segmentos";
import { valorDaVaga, vagasDoTeto } from "../lib/projecao";
import { lerProposta } from "../lib/campanha";
import { EXEMPLO_DIAGNOSTICO, diagnosticar } from "../lib/diagnostico";

let falhas = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? "ok  " : "FALHA"} ${msg}`);
  if (!cond) falhas++;
};

const rest = { nome: "Cantina do Bairro", cozinha: "italiana", ticket_medio: 78 };
for (const s of SEGMENTOS) {
  const e = entradaKit(rest, { dia_semana: 2, hora_inicio: 18.5, hora_fim: 21, semanas: 1, segmento: s.id }, "15% de desconto, até R$ 30");
  const v = validarKit(JSON.stringify(kitTemplate(e)), { tipo: "percentual", valor: 15, limite: 30 }, e);
  ok(v.ok, `texto fixo do kit passa nas regras: ${s.id}${v.ok ? "" : ` → ${v.erros.join(" | ")}`}`);
}
const e = entradaKit(rest, { dia_semana: 2, hora_inicio: 18.5, hora_fim: 21, segmento: "delivery_nunca_veio" }, "15% de desconto");
const equipe = kitTemplate(e).mensagem_equipe;
ok(!/comanda/i.test(equipe) && equipe.split("\n").length === 4, "mensagem da equipe em 4 linhas, sem a palavra comanda");
const recado = recadoDoTurno(e);
ok(segundosDeFala(recado) <= 40 && recado.includes(e.hora_inicio), `recado do turno cabe em 40 s (${segundosDeFala(recado)} s)`);
const cola = colaDeRegras({ beneficio: "15% de desconto, até R$ 30", validade: "ter 01/12, 18h30–21h", horaFim: "21h", descontoMax: 20 });
ok(cola.length >= 10 && cola.every((l) => l.pergunta && l.resposta), `cola tem ${cola.length} respostas`);
ok(cola.filter((l) => l.principal).length === 5, "cola impressa tem as 5 principais");
ok(!cola.some((l) => /comanda/i.test(l.resposta)), "cola não usa a palavra comanda");
ok(!/desconto|cupom|grátis|\d\s*%|R\$/i.test(`${DISPLAY_FIXO.titulo} ${DISPLAY_FIXO.linha}`) && /check-in/.test(DISPLAY_FIXO.linha) && /cardápio/i.test(DISPLAY_FIXO.titulo), "display fixo da mesa é o cardápio e convida ao check-in sem citar desconto");
ok(cola.some((l) => /maquininha/i.test(l.pergunta)), "cola responde a dúvida da maquininha");
ok(cola.some((l) => /check-in/i.test(l.pergunta)), "cola responde a dúvida do check-in");

const f: FatosDoDia = {
  restaurante: "Cantina do Bairro", ate: { hora: 21, minuto: 40 }, comandasAbertas: 14, comandasFechadas: 11,
  somaContas: 2310, cuponsHonrados: 5, descontoDado: 120.5, novosDelivery: 2, novosRegiao: 1, telefonesNovos: 3, escaneamentos: 4, checkins: 2,
};
const t = resumoTemplate(f);
ok(conferirResumo(t, f).length === 0, `resumo fixo passa na própria conferência${conferirResumo(t, f).length ? " → " + conferirResumo(t, f).join(" | ") : ""}`);
ok(conferirResumo(t.replace("14 mesas", "15 mesas"), f).some((x) => x.includes("15")), "resumo com número inventado é recusado");
ok(conferirResumo(t + "\nAproveite!", f).some((x) => x.includes("aproveite")), "resumo com propaganda é recusado");

const a = tokenDaMesa("r1", 7);
ok(a === tokenDaMesa("r1", 7) && a !== tokenDaMesa("r1", 8) && /^[0-9a-f]{24}$/.test(a), "token da mesa é fixo e único por mesa");

// Vagas: em % a vaga separa o limite inteiro; limite menor dá mais mesas; % sem limite é recusado.
const v10 = valorDaVaga({ tipo: "percentual", valor: 5, limite_por_conta: 10 }, 78, 20);
const v5 = valorDaVaga({ tipo: "percentual", valor: 5, limite_por_conta: 5 }, 78, 20);
ok(v10 === 10 && vagasDoTeto(150, 0, 0, v10).total === 15, `5% até R$ 10 com teto R$ 150 dá 15 mesas (${vagasDoTeto(150, 0, 0, v10).total})`);
ok(vagasDoTeto(150, 0, 0, v5).total === 30, "baixar o limite para R$ 5 libera 30 mesas");
const semLimite = lerProposta({ dia_semana: 2, hora_inicio: 18, hora_fim: 20, segmento: "delivery_nunca_veio", tipo: "percentual", valor: 5, teto: 150, limite_por_conta: null });
ok("bloqueios" in semLimite && semLimite.bloqueios.some((b) => b.mensagem.includes("limite")), "desconto em % sem limite é recusado");

// Diagnóstico da página de captação: faixa em clientes e reais, sem cadeiras-hora na tela.
const d = diagnosticar(EXEMPLO_DIAGNOSTICO);
ok(d.clientesMin > 0 && d.clientesMin < d.clientesMax && d.liquidoMin < d.liquidoMax, `exemplo dá ${d.clientesMin} a ${d.clientesMax} clientes, R$ ${d.liquidoMin} a R$ ${d.liquidoMax}`);
ok(d.liquidoMax < d.clientesMax * EXEMPLO_DIAGNOSTICO.ticketMedio, "o valor em reais desconta o desconto");
ok(!!d.sugestao && d.sugestao.startsWith("Terça") && /até R\$ 30/.test(d.sugestao), "a campanha sugerida é a terça e tem limite por conta");
const cheio = diagnosticar({ ...EXEMPLO_DIAGNOSTICO, niveis: {} });
ok(cheio.turnosFracos === 0 && cheio.clientesMax === 0 && cheio.sugestao === null, "sem turno fraco, nenhuma promessa");

console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos passaram");
process.exit(falhas ? 1 : 0);
