"use client";

import { useEffect, useMemo, useState } from "react";
import { NOMES_DIA, formatarHora, formatarMoeda, ordenarDiasSemana } from "@/lib/dominio";
import { lerNumeroBR } from "@/lib/numero";
import { copiar } from "@/lib/copiar";
import { Info } from "./Info";
import {
  DESCONTO_REFERENCIA,
  EXEMPLO_DIAGNOSTICO,
  OCUPACAO_NIVEL,
  PERMANENCIA_H,
  PROXIMO_NIVEL,
  RECUPERACAO_MAX,
  RECUPERACAO_MIN,
  ROTULO_NIVEL,
  SEMANAS_MES,
  diagnosticar,
  type EntradaDiagnostico,
  type Nivel,
} from "@/lib/diagnostico";

// Página de captação: perguntas que o dono sabe responder (mesas, quanto uma pessoa gasta,
// horários e como fica cada turno), resultado em clientes e em reais líquidos, e o contato
// com o próximo passo concreto. A conta é estimativa e diz isso; o teste mostra o número real.

const fmt = new Intl.NumberFormat("pt-BR");
const TODOS_DIAS = ordenarDiasSemana([0, 1, 2, 3, 4, 5, 6]);
const HORAS = Array.from({ length: 19 }, (_, i) => i + 6); // 6h a 24h
const CLASSE: Record<Nivel, string> = { cheio: "c-n3", medio: "c-n1", fraco: "c-v1", vazio: "c-v3" };
const pct = (x: number) => `${Math.round(x * 100)}%`;
const reais = (v: number) => formatarMoeda(v).replace(/,00$/, "");

type TurnoEditavel = { nome: string; inicio: number; fim: number; ativo: boolean };

export function Diagnostico({ meio }: { meio?: React.ReactNode }) {
  const ex = EXEMPLO_DIAGNOSTICO;
  const [temSalao, setTemSalao] = useState(true);
  const [mesas, setMesas] = useState(String(ex.mesas));
  const [porMesa, setPorMesa] = useState(String(ex.porMesa));
  const [ticket, setTicket] = useState(String(ex.ticketMedio));
  const [turnos, setTurnos] = useState<TurnoEditavel[]>(ex.turnos.map((t) => ({ ...t, ativo: true })));
  const [dias, setDias] = useState<number[]>(ex.dias);
  const [niveis, setNiveis] = useState<Record<string, Nivel>>(ex.niveis);
  const [alterou, setAlterou] = useState(false);
  const mexeu = <T,>(f: (v: T) => void) => (v: T) => (setAlterou(true), f(v));

  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [parceiro, setParceiro] = useState<boolean | null>(null);
  const [aceite, setAceite] = useState(false);
  const [origem, setOrigem] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<{ sugestao: string | null } | null>(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    try {
      setOrigem(new URLSearchParams(window.location.search).get("origem"));
    } catch {
      /* sem origem */
    }
  }, []);

  // Turnos desligados saem da conta; os níveis ficam presos ao índice do turno original.
  const ativos = turnos.map((t, i) => ({ ...t, i })).filter((t) => t.ativo && t.fim > t.inicio);
  const entrada: EntradaDiagnostico | null = useMemo(() => {
    const m = lerNumeroBR(mesas);
    const p = lerNumeroBR(porMesa);
    const t = lerNumeroBR(ticket);
    if (!Number.isInteger(m) || m < 1 || !Number.isInteger(p) || p < 1 || !(t > 0) || !ativos.length) return null;
    const niv: Record<string, Nivel> = {};
    for (const d of dias) ativos.forEach((tu, j) => (niv[`${d}-${j}`] = niveis[`${d}-${tu.i}`] ?? "medio"));
    return { capacidade: m * p, ticketMedio: t, turnos: ativos.map(({ nome, inicio, fim }) => ({ nome, inicio, fim })), dias, niveis: niv };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mesas, porMesa, ticket, turnos, dias, niveis]);
  const r = temSalao && entrada ? diagnosticar(entrada) : null;

  function textoParaCopiar() {
    if (!r) return "";
    return [
      `Diagnóstico Mesa Cheia (iFood Comer Fora) · estimativa`,
      `Cerca de ${r.clientesMin} a ${r.clientesMax} clientes a mais por mês.`,
      `Cerca de ${reais(r.liquidoMin)} a ${reais(r.liquidoMax)} a mais no caixa por mês, já tirando o desconto.`,
      r.piores.length ? `Turnos mais fracos: ${r.piores.map((p) => `${p.rotulo} (${p.vaziasPct}% vazio)`).join("; ")}.` : "",
      r.sugestao ? `Primeira campanha sugerida: ${r.sugestao}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const resp = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nome, whatsapp, email, parceiroIfood: parceiro === true, temSalao, aceite, origem, alterouExemplo: alterou, entrada }),
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.erro ?? "Não deu para enviar. Tente de novo.");
      setEnviado({ sugestao: j.sugestao ?? null });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não deu para enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  const zapDigitos = whatsapp.replace(/\D/g, "");
  const podeEnviar = nome.trim().length >= 2 && zapDigitos.length >= 10 && aceite && parceiro !== null && (!temSalao || !!entrada);

  return (
    <>
      <section className="diag-simulacao" id="simulacao" aria-labelledby="t-sim">
        <div className="diag-sim-cabeca">
          <span className="como-selo">Em 1 minuto · sem cadastro</span>
          <h2 id="t-sim">Quanto o seu salão deixa na mesa?</h2>
        </div>

        <div className="duas-colunas">
          <div className="cartao-painel diag-perguntas">
            <fieldset className="campo">
              <legend>Você tem salão aberto ao público?</legend>
              <div className="alternador">
                <button type="button" aria-pressed={temSalao} onClick={() => setTemSalao(true)}>
                  Tenho salão
                </button>
                <button type="button" aria-pressed={!temSalao} onClick={() => setTemSalao(false)}>
                  Só faço delivery
                </button>
              </div>
            </fieldset>

            {temSalao ? (
              <>
                <div className="tres">
                  <label className="campo">
                    Quantas mesas?
                    <span className="entrada">
                      <input inputMode="numeric" value={mesas} onChange={(e) => mexeu(setMesas)(e.target.value)} />
                    </span>
                  </label>
                  <label className="campo">
                    Pessoas por mesa
                    <span className="entrada">
                      <input inputMode="numeric" value={porMesa} onChange={(e) => mexeu(setPorMesa)(e.target.value)} />
                    </span>
                  </label>
                  <label className="campo">
                    Gasto por pessoa
                    <span className="entrada">
                      <span>R$</span>
                      <input inputMode="decimal" value={ticket} onChange={(e) => mexeu(setTicket)(e.target.value)} />
                    </span>
                  </label>
                </div>
                <p className="legenda">Gasto por pessoa: a conta da mesa no salão dividida pelo número de pessoas.</p>

                <fieldset className="campo">
                  <legend>Horários do salão</legend>
                  {turnos.map((t, i) => (
                    <div key={t.nome} className="diag-turno">
                      <label className="diag-turno-nome">
                        <input
                          type="checkbox"
                          checked={t.ativo}
                          onChange={(e) => mexeu(setTurnos)(turnos.map((x, j) => (j === i ? { ...x, ativo: e.target.checked } : x)))}
                        />
                        {t.nome}
                      </label>
                      <select
                        aria-label={`${t.nome}: abre às`}
                        value={t.inicio}
                        disabled={!t.ativo}
                        onChange={(e) => mexeu(setTurnos)(turnos.map((x, j) => (j === i ? { ...x, inicio: Number(e.target.value) } : x)))}
                      >
                        {HORAS.slice(0, -1).map((h) => (
                          <option key={h} value={h}>
                            {formatarHora(h)}
                          </option>
                        ))}
                      </select>
                      <span>às</span>
                      <select
                        aria-label={`${t.nome}: fecha às`}
                        value={t.fim}
                        disabled={!t.ativo}
                        onChange={(e) => mexeu(setTurnos)(turnos.map((x, j) => (j === i ? { ...x, fim: Number(e.target.value) } : x)))}
                      >
                        {HORAS.filter((h) => h > t.inicio).map((h) => (
                          <option key={h} value={h}>
                            {formatarHora(h)}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </fieldset>

                <div className="campo">
                  <span id="rot-dias">Dias abertos</span>
                  <div className="dias dias-7" role="group" aria-labelledby="rot-dias">
                    {TODOS_DIAS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        className="opcao"
                        aria-pressed={dias.includes(d)}
                        onClick={() => mexeu(setDias)(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d])}
                      >
                        {NOMES_DIA[d]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="campo">
                  <span>Como costuma ficar cada turno? Toque para trocar.</span>
                  <div className="rolagem">
                    <table className="grade grade-diagnostico">
                      <thead>
                        <tr>
                          <th />
                          {ordenarDiasSemana(dias).map((d) => (
                            <th key={d} scope="col">
                              {NOMES_DIA[d]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {ativos.map((t) => (
                          <tr key={t.nome}>
                            <th scope="row">{t.nome}</th>
                            {ordenarDiasSemana(dias).map((d) => {
                              const k = `${d}-${t.i}`;
                              const n = niveis[k] ?? "medio";
                              return (
                                <td key={k} className={CLASSE[n]}>
                                  <button
                                    type="button"
                                    className="nivel"
                                    onClick={() => mexeu(setNiveis)({ ...niveis, [k]: PROXIMO_NIVEL[n] })}
                                    aria-label={`${NOMES_DIA[d]} ${t.nome}: ${ROTULO_NIVEL[n]}. Toque para trocar.`}
                                  >
                                    {ROTULO_NIVEL[n]}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="legenda-grade">
                    {(["cheio", "medio", "fraco", "vazio"] as Nivel[]).map((n) => (
                      <span key={n}>
                        <i className={CLASSE[n]} />
                        {ROTULO_NIVEL[n]}: cerca de {pct(OCUPACAO_NIVEL[n])} das mesas ocupadas
                      </span>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <p className="diag-so-delivery">
                O Mesa Cheia enche mesas que já existem. Se você pensa em abrir o salão, deixe o contato abaixo: o time do
                iFood Comer Fora fala com você sobre reservas e retirada no balcão.
              </p>
            )}
          </div>

          {temSalao && (
            <div className="cartao-painel diag-resultado-novo" aria-live="polite">
              <h3>O que a conta mostra</h3>
              {!r ? (
                <p className="legenda">Preencha mesas, pessoas por mesa, gasto por pessoa e ao menos um horário.</p>
              ) : r.turnosFracos === 0 ? (
                <p className="legenda">
                  Nenhum turno marcado como fraco ou muito vazio. O Mesa Cheia serve para os horários em que sobra lugar: toque
                  nos turnos da grade para marcar.
                </p>
              ) : (
                <>
                  <div>
                    <span className="kpi-rotulo">Clientes a mais por mês</span>
                    <span className="diag-numero">
                      {fmt.format(r.clientesMin)} a {fmt.format(r.clientesMax)}
                    </span>
                  </div>
                  <div>
                    <span className="kpi-rotulo">
                      A mais no caixa por mês, já tirando o desconto{" "}
                      <Info
                        texto={`Turnos marcados: cheio ${pct(OCUPACAO_NIVEL.cheio)}, médio ${pct(OCUPACAO_NIVEL.medio)}, fraco ${pct(OCUPACAO_NIVEL.fraco)}, muito vazio ${pct(OCUPACAO_NIVEL.vazio)} de ocupação. Conta: ${pct(RECUPERACAO_MIN)} a ${pct(RECUPERACAO_MAX)} dos lugares vazios dos turnos fracos ocupados, ${String(SEMANAS_MES).replace(".", ",")} semanas por mês, ${String(PERMANENCIA_H).replace(".", ",")}h por mesa, ${pct(DESCONTO_REFERENCIA)} de desconto na conta.`}
                      />
                    </span>
                    <span className="diag-valor">
                      {reais(r.liquidoMin)} a {reais(r.liquidoMax)}
                    </span>
                  </div>
                  <div>
                    <span className="kpi-rotulo">Turnos mais fracos</span>
                    <ul className="diag-piores">
                      {r.piores.map((p) => (
                        <li key={p.rotulo}>
                          <b>{p.rotulo}</b> · cerca de {p.vaziasPct}% dos lugares vazios
                        </li>
                      ))}
                    </ul>
                  </div>
                  {r.sugestao && (
                    <div className="diag-sugestao">
                      <span className="kpi-rotulo">A primeira campanha que sugerimos</span>
                      <p>{r.sugestao}</p>
                    </div>
                  )}
                  <p className="legenda">É uma estimativa com o que você marcou. O teste mostra o seu número real, medido contra quem não recebeu a oferta.</p>
                  <button
                    type="button"
                    className="botao"
                    onClick={async () => {
                      if (await copiar(textoParaCopiar())) {
                        setCopiado(true);
                        setTimeout(() => setCopiado(false), 2500);
                      }
                    }}
                  >
                    {copiado ? "Copiado" : "Copiar para mandar ao sócio"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {meio}

      <section className="cartao-painel diag-contato" id="contato" aria-labelledby="t-quero">
        {enviado ? (
          <div className="diag-enviado" role="status">
            <h2 id="t-quero">Pronto, {nome.trim()}.</h2>
            <p>
              Em até 1 dia útil, alguém do time do iFood Comer Fora chama você no WhatsApp
              {enviado.sugestao ? " com esta primeira campanha para você aprovar ou mudar:" : "."}
            </p>
            {enviado.sugestao && <p className="diag-sugestao-final">{enviado.sugestao}</p>}
            <p className="legenda">O primeiro mês é um teste sem tarifa. Você vê o resultado medido antes de decidir.</p>
            <a className="botao primario" href="/">
              Ver como funciona na prática →
            </a>
          </div>
        ) : (
          <>
            <h2 id="t-quero">Quero testar na minha casa</h2>
            <p className="legenda">Um mês de teste sem tarifa. O desconto sai do seu caixa, até o teto que você escolher.</p>
            <form className="form-regras diag-form" onSubmit={enviar}>
              <label className="campo">
                Nome do restaurante
                <span className="entrada">
                  <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="organization" required />
                </span>
              </label>
              <label className="campo">
                WhatsApp com DDD
                <span className="entrada">
                  <input inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(11) 98765-4321" required />
                </span>
              </label>
              <label className="campo">
                E-mail <small className="legenda">(opcional)</small>
                <span className="entrada">
                  <input inputMode="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </span>
              </label>
              <fieldset className="campo">
                <legend>Já é parceiro iFood?</legend>
                <div className="alternador">
                  <button type="button" aria-pressed={parceiro === true} onClick={() => setParceiro(true)}>
                    Sim
                  </button>
                  <button type="button" aria-pressed={parceiro === false} onClick={() => setParceiro(false)}>
                    Ainda não
                  </button>
                </div>
              </fieldset>
              <label className="casa-aceite">
                <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
                <span>Aceito que o iFood use este contato só para falar sobre o Mesa Cheia. Posso pedir para apagar quando quiser.</span>
              </label>
              {erro && <p className="erro">{erro}</p>}
              <button className="botao primario" disabled={enviando || !podeEnviar}>
                {enviando ? "Enviando…" : "Quero meu mês de teste"}
              </button>
            </form>
          </>
        )}
      </section>
    </>
  );
}
