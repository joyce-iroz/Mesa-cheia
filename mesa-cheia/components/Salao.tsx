"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { calcularDesconto } from "@/lib/campanha";
import { FUSO, formatarMoeda } from "@/lib/dominio";
import { mascararTelefone } from "@/lib/telefone";
import { formatarNumeroBR, lerNumeroBR } from "@/lib/numero";
import { FALA_SEM_BENEFICIO, FALA_SEM_VAGA, falaChegada, falaJaUsado } from "@/lib/kit-regras";
import type { RespostaConsulta } from "@/lib/resgate";
import type { ComandaView, DetalheComanda, RespostaAbertura } from "@/lib/comanda";

// Comanda aberta pelo celular: o garçom digita mesa e telefone uma vez, na chegada. A oferta
// do cliente (se houver) fica garantida ali. Na conta, ele toca na mesa: não digita de novo.

type Fechamento = { mesa: number; valorConta: number; desconto: number; aPagar: number; novo: boolean };

type Estado =
  | { fase: "digitando" }
  | { fase: "abrindo" }
  | { fase: "falha"; mensagem: string }
  | { fase: "aberta"; r: RespostaAbertura; telefone: string }
  | { fase: "lista" }
  | { fase: "carregando" }
  | { fase: "conta"; d: Extract<DetalheComanda, { aberta: true }> }
  | { fase: "fechada"; f: Fechamento; nome: string | null };

type Aba = "abrir" | "comandas";

const horaCurta = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "short", hour: "2-digit", minute: "2-digit" });
const soHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const dataCurta = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });

async function pedir<T>(url: string, corpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: corpo === undefined ? "GET" : "POST",
    headers: corpo === undefined ? undefined : { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.erro ?? json.mensagem ?? "Falha na conexão");
  return json as T;
}

export function Salao() {
  const [aba, setAbaEstado] = useState<Aba>("abrir");
  const [comandas, setComandas] = useState<ComandaView[]>([]);
  const [mesa, setMesa] = useState(1);
  const [mesaTocada, setMesaTocada] = useState(false); // o garçom escolheu a mesa: não sugerir outra
  const [digitos, setDigitos] = useState("");
  const [estado, setEstado] = useState<Estado>({ fase: "digitando" });

  const recarregar = useCallback(async () => {
    try {
      const { comandas: lista } = await pedir<{ comandas: ComandaView[] }>("/api/salao/comandas");
      setComandas(lista);
      return lista;
    } catch {
      return null;
    }
  }, []);

  // A primeira mesa livre é a sugestão, até o garçom mexer.
  useEffect(() => {
    if (mesaTocada) return;
    const ocupadas = new Set(comandas.map((c) => c.mesa));
    let m = 1;
    while (ocupadas.has(m)) m++;
    setMesa(m);
  }, [comandas, mesaTocada]);

  useEffect(() => {
    recarregar();
    try {
      const salvo = localStorage.getItem("mesa-cheia-aba-salao");
      if (salvo === "comandas") {
        setAbaEstado("comandas");
        setEstado({ fase: "lista" });
      }
    } catch {
      /* sem armazenamento: fica em "abrir" */
    }
  }, [recarregar]);

  function setAba(a: Aba) {
    setAbaEstado(a);
    try {
      localStorage.setItem("mesa-cheia-aba-salao", a);
    } catch {
      /* ignora */
    }
    setDigitos("");
    setColando(false);
    setEstado(a === "abrir" ? { fase: "digitando" } : { fase: "lista" });
    recarregar();
  }

  async function abrir(tel: string) {
    setEstado({ fase: "abrindo" });
    try {
      const r = await pedir<RespostaAbertura>("/api/salao/comandas", { telefone: tel, mesa });
      setEstado({ fase: "aberta", r, telefone: tel });
      setMesaTocada(false);
      recarregar();
    } catch (e) {
      setEstado({ fase: "falha", mensagem: e instanceof Error ? e.message : "Falha ao abrir a comanda" });
    }
  }

  const digitando = aba === "abrir" && (estado.fase === "digitando" || estado.fase === "falha");

  function tecla(t: string) {
    if (!digitando) return;
    if (t === "apagar") return setDigitos((d) => d.slice(0, -1));
    if (t === "limpar") return setDigitos("");
    if (digitos.length >= 11) return;
    const novo = digitos + t;
    setDigitos(novo);
    if (novo.length === 11) abrir(novo);
  }

  /** Telefone colado ou digitado no teclado físico: fica só com os dígitos, sem o 55 do país. */
  function receber(texto: string) {
    if (!digitando) return false;
    let d = texto.replace(/\D/g, "");
    if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
    if (!d) return false;
    d = d.slice(0, 11);
    setDigitos(d);
    if (d.length === 11) abrir(d);
    return true;
  }

  const [colando, setColando] = useState(false);
  async function colar() {
    try {
      const t = await navigator.clipboard.readText();
      if (receber(t)) return;
    } catch {
      /* navegador sem permissão de leitura: mostra o campo para colar à mão */
    }
    setColando(true);
  }

  // Ctrl+V e teclado físico funcionam na tela inteira, para testar no computador.
  const receberRef = useRef(receber);
  receberRef.current = receber;
  const teclaRef = useRef(tecla);
  teclaRef.current = tecla;
  useEffect(() => {
    function aoColar(e: ClipboardEvent) {
      if (e.target instanceof HTMLInputElement) return;
      const t = e.clipboardData?.getData("text") ?? "";
      if (receberRef.current(t)) e.preventDefault();
    }
    function aoTeclar(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) teclaRef.current(e.key);
      else if (e.key === "Backspace") teclaRef.current("apagar");
    }
    document.addEventListener("paste", aoColar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("paste", aoColar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, []);

  function novaComanda() {
    setDigitos("");
    setColando(false);
    setEstado({ fase: "digitando" });
  }

  async function abrirConta(c: ComandaView) {
    setEstado({ fase: "carregando" });
    try {
      const d = await pedir<DetalheComanda>(`/api/salao/comandas/${c.id}`);
      if (d.aberta) setEstado({ fase: "conta", d });
      else setEstado({ fase: "fechada", f: d.fechada, nome: d.comanda.nome });
    } catch (e) {
      setEstado({ fase: "falha", mensagem: e instanceof Error ? e.message : "Falha ao abrir a mesa" });
    }
  }

  function voltarALista() {
    setEstado({ fase: "lista" });
    recarregar();
  }

  const ativoNaConta = estado.fase === "conta" && estado.d.consulta.tipo === "ativo";

  // Na lista de comandas, atualiza a cada 5 s: quem faz check-in pelo QR da mesa aparece sozinho.
  const naLista = aba === "comandas" && estado.fase === "lista";
  useEffect(() => {
    if (!naLista) return;
    const t = setInterval(recarregar, 5000);
    return () => clearInterval(t);
  }, [naLista, recarregar]);

  return (
    <div className={`salao ${ativoNaConta ? "com-beneficio" : ""}`}>
      <div className="salao-modo" role="group" aria-label="O que fazer">
        <button type="button" aria-pressed={aba === "abrir"} onClick={() => setAba("abrir")}>
          Abrir comanda
        </button>
        <button type="button" aria-pressed={aba === "comandas"} onClick={() => setAba("comandas")}>
          Comandas{comandas.length > 0 && <span className="salao-qtd">{comandas.length}</span>}
        </button>
      </div>

      {aba === "abrir" && (estado.fase === "digitando" || estado.fase === "abrindo" || estado.fase === "falha") && (
        <>
          <div className="salao-mesa">
            <span>Mesa</span>
            <Contador
              valor={mesa}
              min={1}
              max={999}
              rotulo="mesa"
              ocupado={comandas.some((c) => c.mesa === mesa)}
              aoMudar={(n) => {
                setMesa(n);
                setMesaTocada(true);
              }}
            />
          </div>
          <p className="visor-rotulo">Celular do cliente: abre a comanda e garante a oferta, se ele tiver</p>
          <Visor digitos={digitos} compacto={false} />
          {estado.fase === "digitando" && digitos.length < 11 && (
            <p className="salao-status">A comanda abre sozinha no 11º dígito</p>
          )}
          {estado.fase === "abrindo" && <p className="salao-status">Abrindo a comanda…</p>}
          {estado.fase === "falha" && (
            <p className="salao-status">
              {estado.mensagem}{" "}
              <button className="link" onClick={() => abrir(digitos)} disabled={digitos.length !== 11}>
                Tentar de novo
              </button>
            </p>
          )}
          <div className="espaco" />
          {colando ? (
            <label className="campo-colar">
              <span>Cole o telefone aqui</span>
              <input
                inputMode="tel"
                autoFocus
                placeholder="(11) 98765-4321"
                onPaste={(e) => {
                  e.preventDefault();
                  if (receber(e.clipboardData.getData("text"))) setColando(false);
                }}
                onChange={(e) => {
                  if (e.target.value.replace(/\D/g, "").length >= 11 && receber(e.target.value)) setColando(false);
                }}
              />
            </label>
          ) : (
            <button type="button" className="botao-colar" onClick={colar} disabled={estado.fase === "abrindo"}>
              Colar telefone
            </button>
          )}
          <Teclado aoTeclar={tecla} desativado={estado.fase === "abrindo"} />
        </>
      )}

      {estado.fase === "aberta" && (
        <ComandaAberta
          r={estado.r}
          telefone={estado.telefone}
          aoAtualizar={(comanda) => setEstado({ ...estado, r: { ...estado.r, comanda } })}
          aoNova={novaComanda}
        />
      )}

      {aba === "comandas" && estado.fase === "lista" && (
        <ListaComandas comandas={comandas} aoEscolher={abrirConta} aoAbrir={() => setAba("abrir")} />
      )}
      {aba === "comandas" && estado.fase === "carregando" && <p className="salao-status">Abrindo a mesa…</p>}
      {aba === "comandas" && estado.fase === "falha" && (
        <>
          <p className="salao-status">{estado.mensagem}</p>
          <button className="botao-grande" onClick={voltarALista}>
            Voltar às comandas
          </button>
        </>
      )}

      {estado.fase === "conta" && (
        <CartaoConta
          d={estado.d}
          aoFechar={(f) => setEstado({ fase: "fechada", f, nome: estado.d.comanda.nome })}
          aoVoltar={voltarALista}
        />
      )}

      {estado.fase === "fechada" && (
        <>
          <CartaoFechado f={estado.f} nome={estado.nome} />
          <div className="espaco" />
          <button className="botao-grande claro" onClick={voltarALista}>
            Voltar às comandas
          </button>
        </>
      )}
    </div>
  );
}

/** Depois de abrir: o que a mesa tem e a fala de chegada. Telefone novo pergunta o aceite. */
function ComandaAberta({
  r,
  telefone,
  aoAtualizar,
  aoNova,
}: {
  r: RespostaAbertura;
  telefone: string;
  aoAtualizar: (c: ComandaView) => void;
  aoNova: () => void;
}) {
  const { comanda: c, consulta } = r;
  const foraDaBase = c.nome === null;
  const [aceite, setAceite] = useState<"pergunta" | "enviando" | "aceitou" | "recusou">(
    c.telefoneNovo ? "aceitou" : foraDaBase ? "pergunta" : "aceitou",
  );
  const [erro, setErro] = useState<string | null>(null);

  async function aceitar() {
    setAceite("enviando");
    setErro(null);
    try {
      const { comanda } = await pedir<{ comanda: ComandaView }>(`/api/salao/comandas/${c.id}/consentimento`, { telefone });
      aoAtualizar(comanda);
      setAceite("aceitou");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao registrar");
      setAceite("pergunta");
    }
  }

  return (
    <>
      <div className={`cartao ${consulta.tipo === "ativo" ? "ativo" : ""}`}>
        <div className="cartao-topo">
          <p className="cartao-nome">
            Mesa {c.mesa} · {c.nome ?? "telefone novo"} <span className="mono">{c.telefone}</span>
          </p>
          {r.jaAberta && <p className="cartao-demo">já estava aberta</p>}
        </div>
        {consulta.tipo === "ativo" ? (
          <>
            <p className="cartao-destaque">Cupom garantido</p>
            <p className="cartao-linha">
              <b>{consulta.beneficio}</b> na conta desta mesa · vale {consulta.validade}
            </p>
            <p className="cartao-reserva">
              {consulta.reserva.origem === "confirmacao"
                ? "Confirmou pela mensagem."
                : `Vaga guardada até ${horaCurta.format(new Date(consulta.reserva.ate))}.`}
            </p>
          </>
        ) : (
          <>
            <p className="cartao-destaque cartao-destaque-neutro">Comanda aberta</p>
            <p className="cartao-linha">
              {consulta.tipo === "resgatado"
                ? "A oferta deste telefone já foi usada."
                : consulta.motivo === "sem_vaga"
                  ? "Tinha oferta, mas as vagas acabaram antes de ele chegar."
                  : "Sem oferta ativa para este telefone."}
            </p>
          </>
        )}
      </div>

      {consulta.tipo === "ativo" && <Fala texto={falaChegada(consulta.reserva, consulta.beneficio)} />}
      {consulta.tipo === "ativo" && <Cola linhas={consulta.cola} />}
      {consulta.tipo === "nenhum" && !foraDaBase && (
        <Fala texto={consulta.motivo === "sem_vaga" ? FALA_SEM_VAGA : FALA_SEM_BENEFICIO} />
      )}
      {consulta.tipo === "resgatado" && <Fala texto={falaJaUsado(`em ${dataCurta.format(new Date(consulta.resgatadoEm))}`)} />}

      {foraDaBase && aceite !== "aceitou" && aceite !== "recusou" && (
        <div className="cartao consentimento">
          <p className="cartao-linha">
            <b>Telefone novo.</b> Pergunte: “Posso cadastrar seu número para você receber as ofertas desta casa no iFood
            Comer Fora?”
          </p>
          <div className="consentimento-botoes">
            <button className="botao-grande primario" onClick={aceitar} disabled={aceite === "enviando"}>
              {aceite === "enviando" ? "Registrando…" : "Aceitou"}
            </button>
            <button className="botao-grande" onClick={() => setAceite("recusou")} disabled={aceite === "enviando"}>
              Não quis
            </button>
          </div>
          {erro && <p className="salao-status">{erro}</p>}
        </div>
      )}
      {c.telefoneNovo && <p className="salao-status verde">Cadastrado. As próximas ofertas chegam no iFood dele.</p>}
      {foraDaBase && aceite === "recusou" && (
        <p className="salao-status">Tudo bem. A comanda segue aberta só com os 4 últimos dígitos.</p>
      )}

      <p className="salao-status">Na hora da conta, toque na mesa {c.mesa} em “Comandas”.</p>
      <div className="espaco" />
      <button className="botao-grande claro" onClick={aoNova}>
        Nova comanda
      </button>
    </>
  );
}

function ListaComandas({
  comandas,
  aoEscolher,
  aoAbrir,
}: {
  comandas: ComandaView[];
  aoEscolher: (c: ComandaView) => void;
  aoAbrir: () => void;
}) {
  if (comandas.length === 0)
    return (
      <>
        <div className="cartao neutro">
          <p>Nenhuma comanda aberta.</p>
        </div>
        <div className="espaco" />
        <button className="botao-grande primario" onClick={aoAbrir}>
          Abrir comanda
        </button>
      </>
    );
  return (
    <ul className="lista-comandas">
      {comandas.map((c) => (
        <li key={c.id}>
          <button type="button" className={`comanda ${c.beneficio ? "comanda-oferta" : ""}`} onClick={() => aoEscolher(c)}>
            <span className="comanda-mesa">
              <small>mesa</small>
              {c.mesa}
            </span>
            <span className="comanda-info">
              <b>
                {c.nome ?? "Telefone novo"}
                {c.origem === "qr" && <span className="comanda-qr">check-in pelo app</span>}
              </b>
              <span className="mono">{c.telefone}</span>
              <small>aberta às {soHora.format(new Date(c.abertaEm))}</small>
            </span>
            <span className={`comanda-selo ${c.beneficio ? "" : "comanda-selo-neutro"}`}>
              {c.beneficio ? `${c.beneficio} garantido` : "sem oferta"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Fechamento da conta. Com oferta, mostra a prévia do desconto; sem, só registra a conta. */
function CartaoConta({
  d,
  aoFechar,
  aoVoltar,
}: {
  d: Extract<DetalheComanda, { aberta: true }>;
  aoFechar: (f: Fechamento) => void;
  aoVoltar: () => void;
}) {
  const { comanda: c } = d;
  const r: RespostaConsulta = d.consulta;
  const ativo = r.tipo === "ativo" ? r : null;
  const [conta, setConta] = useState("");
  const [pessoas, setPessoas] = useState(2);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [semOferta, setSemOferta] = useState(false); // a oferta caiu: o garçom fecha sem desconto
  const travado = useRef(false); // segura toque duplo antes do re-render

  const valorConta = lerNumeroBR(conta);
  const previa = ativo && !semOferta ? calcularDesconto(ativo.calculo, valorConta, ativo.calculo.descontoMax, ativo.calculo.tetoRestante) : null;
  const podeFechar = valorConta > 0 && !enviando;

  async function fechar() {
    if (travado.current || !podeFechar) return;
    travado.current = true;
    setEnviando(true);
    setErro(null);
    try {
      const f = await pedir<Fechamento>(`/api/salao/comandas/${c.id}/fechar`, {
        valor_conta: valorConta,
        pessoas,
        sem_desconto: semOferta,
      });
      aoFechar(f);
    } catch (e) {
      // Reenviar é seguro: a comanda fecha uma vez e o resgate é idempotente.
      const msg = e instanceof Error && e.message ? e.message : "Sem conexão. Toque em Fechar de novo.";
      setErro(msg);
      if (ativo && /não está mais ativo|acabaram/.test(msg)) setSemOferta(true);
      travado.current = false;
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <div className={`cartao ${ativo && !semOferta ? "ativo" : ""}`}>
        <div>
          <div className="cartao-topo">
            <p className="cartao-nome">
              Mesa {c.mesa} · {c.nome ?? "telefone novo"} <span className="mono">{c.telefone}</span>
            </p>
            {ativo?.antesDaJanela && <p className="cartao-demo">demo: antes da janela</p>}
          </div>
          {ativo && !semOferta ? (
            <>
              <p className="cartao-destaque">{ativo.beneficio}</p>
              <p className="cartao-linha">
                Garantido na abertura da comanda · código <b className="mono">{ativo.codigo}</b>
              </p>
            </>
          ) : (
            <p className="cartao-linha">{semOferta ? "A oferta não vale mais. Feche sem desconto." : "Mesa sem oferta: só registre a conta."}</p>
          )}
        </div>

        <div className="conta-e-mesa">
          <label className="campo-conta">
            <span className="so-leitor">Valor da conta</span>
            <span className="campo-moeda">
              <span>R$</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                placeholder="valor da conta"
                value={conta}
                onChange={(e) => setConta(e.target.value.replace(/[^\d,.]/g, ""))}
                onBlur={() => {
                  const n = lerNumeroBR(conta);
                  if (Number.isFinite(n)) setConta(formatarNumeroBR(n));
                }}
                autoFocus
              />
            </span>
          </label>
          <Contador valor={pessoas} min={1} max={20} rotulo="pessoas" aoMudar={setPessoas} />
        </div>

        {previa && ativo && (
          <div className="parciais">
            <div>
              <span>Desconto</span>
              <b>{valorConta > 0 ? formatarMoeda(previa.desconto) : "—"}</b>
              {previa.limitadoPor === "limite" && ativo.calculo.limite_por_conta && (
                <small>limitado a {formatarMoeda(ativo.calculo.limite_por_conta)} por conta</small>
              )}
              {previa.limitadoPor === "desconto_max" && <small>limitado a {ativo.calculo.descontoMax}% da conta</small>}
              {previa.limitadoPor === "teto" && <small>limitado pelo teto da campanha</small>}
            </div>
            <div>
              <span>Cobrar</span>
              <b>{valorConta > 0 ? formatarMoeda(valorConta - previa.desconto) : "—"}</b>
            </div>
          </div>
        )}
        {erro && <p className="salao-status">{erro}</p>}
      </div>

      {ativo && !semOferta && ativo.script && <Fala texto={ativo.script} />}
      {ativo && !semOferta && <Cola linhas={ativo.cola} />}

      <div className="espaco" />
      <button className="botao-grande primario" onClick={fechar} disabled={!podeFechar}>
        {enviando ? "Fechando…" : ativo && !semOferta ? "Aplicar e fechar a conta" : "Fechar a conta"}
      </button>
      {ativo && !semOferta && (
        <button type="button" className="link salao-sem-desconto" onClick={() => setSemOferta(true)} disabled={enviando}>
          Fechar sem o desconto (o cliente preferiu outra promoção)
        </button>
      )}
      <button className="botao-grande" onClick={aoVoltar} disabled={enviando}>
        Voltar
      </button>
    </>
  );
}

/** Dúvidas que o cliente faz na mesa, com a resposta da regra. Fechada até o garçom precisar. */
function Cola({ linhas }: { linhas: { pergunta: string; resposta: string }[] }) {
  if (!linhas?.length) return null;
  return (
    <details className="cola">
      <summary>Dúvidas do cliente · {linhas.length} respostas prontas</summary>
      <dl>
        {linhas.map((l) => (
          <div key={l.pergunta}>
            <dt>{l.pergunta}</dt>
            <dd>{l.resposta}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function CartaoFechado({ f, nome }: { f: Fechamento; nome: string | null }) {
  return (
    <div className="cartao aplicado">
      <div className="aplicado-cabeca">
        <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
          <circle cx="14" cy="14" r="13" fill="none" stroke="#5bd08a" strokeWidth="2" />
          <path d="M8.5 14.5l3.8 3.8 7.2-8" fill="none" stroke="#5bd08a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>
          Mesa {f.mesa} fechada{nome ? ` · ${nome}` : ""}
        </span>
      </div>
      <div className="aplicado-valor">
        <span>Cobrar</span>
        <b>{formatarMoeda(f.aPagar)}</b>
      </div>
      <div className="aplicado-detalhe">
        <div>
          <span>Conta</span>
          <b>{formatarMoeda(f.valorConta)}</b>
        </div>
        <div>
          <span>Desconto</span>
          <b>{f.desconto > 0 ? `− ${formatarMoeda(f.desconto)}` : "—"}</b>
        </div>
      </div>
      {!f.novo && <p className="cartao-linha" style={{ color: "var(--verde-suave)" }}>Já estava fechada; nada foi cobrado duas vezes.</p>}
    </div>
  );
}

function Fala({ texto }: { texto: string }) {
  return (
    <figure className="fala">
      <figcaption>O que dizer ao cliente</figcaption>
      <blockquote>{texto}</blockquote>
    </figure>
  );
}

function Contador({
  valor,
  min,
  max,
  rotulo,
  ocupado,
  aoMudar,
}: {
  valor: number;
  min: number;
  max: number;
  rotulo: "mesa" | "pessoas";
  ocupado?: boolean;
  aoMudar: (n: number) => void;
}) {
  const legenda = rotulo === "mesa" ? (ocupado ? "ocupada" : "livre") : valor === 1 ? "pessoa" : "pessoas";
  return (
    <div className={`mesa ${ocupado ? "mesa-ocupada" : ""}`} role="group" aria-label={rotulo === "mesa" ? "Número da mesa" : "Pessoas na mesa"}>
      <button type="button" aria-label={rotulo === "mesa" ? "Mesa anterior" : "Menos uma pessoa"} onClick={() => aoMudar(Math.max(min, valor - 1))}>
        −
      </button>
      <span>
        <b>{valor}</b>
        <small>{legenda}</small>
      </span>
      <button type="button" aria-label={rotulo === "mesa" ? "Próxima mesa" : "Mais uma pessoa"} onClick={() => aoMudar(Math.min(max, valor + 1))}>
        +
      </button>
    </div>
  );
}

/** Mostra a máscara com os dígitos ocultos apagados e o próximo dígito em vermelho. */
function Visor({ digitos, compacto }: { digitos: string; compacto: boolean }) {
  const mascara = mascararTelefone(digitos);
  const primeiroVazio = mascara.indexOf("_");
  return (
    <div className={`visor ${compacto ? "compacto" : ""}`} aria-label={`Telefone, ${digitos.length} de 11 dígitos`}>
      {[...mascara].map((ch, i) => (
        <span key={i} className={ch === "•" ? "oculto" : ch === "_" ? (i === primeiroVazio ? "falta" : "oculto") : undefined}>
          {ch}
        </span>
      ))}
    </div>
  );
}

function Teclado({ aoTeclar, desativado }: { aoTeclar: (t: string) => void; desativado: boolean }) {
  const teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "limpar", "0", "apagar"];
  return (
    <div className="teclado">
      {teclas.map((t) => (
        <button
          key={t}
          className={`tecla ${t.length > 1 ? "tecla-acao" : ""}`}
          onClick={() => aoTeclar(t)}
          disabled={desativado}
          aria-label={t === "apagar" ? "Apagar último dígito" : t === "limpar" ? "Limpar" : t}
        >
          {t === "apagar" ? "⌫" : t === "limpar" ? "Limpar" : t}
        </button>
      ))}
    </div>
  );
}
