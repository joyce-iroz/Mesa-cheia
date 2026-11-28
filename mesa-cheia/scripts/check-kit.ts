// npm run test:kit — regras puras do kit, da cola, do resumo e do token da mesa, sem banco.
import { entradaKit, kitTemplate, validarKit } from "../lib/kit-regras";
import { colaDeRegras } from "../lib/cola";
import { conferirResumo, resumoTemplate, type FatosDoDia } from "../lib/resumo-regras";
import { tokenDaMesa } from "../lib/hash";
import { SEGMENTOS } from "../lib/segmentos";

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
const ruim = { ...kitTemplate(e), display_titulo: "15% de desconto na mesa", display_linha: "Peça seu cupom ao garçom." };
const v2 = validarKit(JSON.stringify(ruim), { tipo: "percentual", valor: 15 }, e);
ok(!v2.ok && v2.erros.some((x) => x.startsWith("display_titulo")), "display com desconto é recusado");
ok(!v2.ok && v2.erros.some((x) => x.includes("escanear")), "display sem pedir para escanear é recusado");
const semCheckin = { ...kitTemplate(e), display_titulo: "Siga a casa", display_linha: "Escaneie o código e siga a casa no iFood." };
const v3 = validarKit(JSON.stringify(semCheckin), { tipo: "percentual", valor: 15 }, e);
ok(!v3.ok && v3.erros.some((x) => x.includes("check-in")), "display que não convida ao check-in é recusado");

const cola = colaDeRegras({ beneficio: "15% de desconto, até R$ 30", validade: "ter 01/12, 18h30–21h", horaFim: "21h", descontoMax: 20 });
ok(cola.length >= 10 && cola.every((l) => l.pergunta && l.resposta), `cola tem ${cola.length} respostas`);
ok(cola.some((l) => /maquininha/i.test(l.pergunta)), "cola responde a dúvida da maquininha");
ok(cola.some((l) => /check-in/i.test(l.pergunta)), "cola responde a dúvida do check-in");

const f: FatosDoDia = {
  restaurante: "Cantina do Bairro", ate: { hora: 21, minuto: 40 }, comandasAbertas: 14, comandasFechadas: 11,
  somaContas: 2310, cuponsHonrados: 5, descontoDado: 120.5, novosDelivery: 2, novosRegiao: 1, telefonesNovos: 3, escaneamentos: 4, checkins: 2,
};
const t = resumoTemplate(f);
ok(conferirResumo(t, f).length === 0, `resumo fixo passa na própria conferência${conferirResumo(t, f).length ? " → " + conferirResumo(t, f).join(" | ") : ""}`);
ok(conferirResumo(t.replace("14 comandas", "15 comandas"), f).some((x) => x.includes("15")), "resumo com número inventado é recusado");
ok(conferirResumo(t + "\nAproveite!", f).some((x) => x.includes("aproveite")), "resumo com propaganda é recusado");

const a = tokenDaMesa("r1", 7);
ok(a === tokenDaMesa("r1", 7) && a !== tokenDaMesa("r1", 8) && /^[0-9a-f]{24}$/.test(a), "token da mesa é fixo e único por mesa");

console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos passaram");
process.exit(falhas ? 1 : 0);
