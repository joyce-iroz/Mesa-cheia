"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { mostrarMarcador, segundosDeFala } from "@/lib/kit-regras";
import type { Kit } from "@/lib/kit";
import type { LinhaCola } from "@/lib/cola";
import { copiar } from "@/lib/copiar";

// "Preparar a campanha": o kit em três passos, na ordem em que acontecem. Avisar a equipe
// (véspera ou antes do turno), imprimir para o salão, e a fala da conta, que já aparece no app.
// A IA escreve os textos; o código confere; o dono pode mudar qualquer um.

export type ItemKit = {
  campanhaId: string;
  rotulo: string; // "Ter 18h30–20h · 01/12"
  beneficio: string;
  kit: Kit | null;
  recado: string; // recado do turno, texto fixo em código
  cola: LinhaCola[];
};

type Campo = "script_garcom" | "mensagem_equipe" | "cartaz_titulo" | "cartaz_linha";
const CAMPOS_DO_PASSO: Record<1 | 2 | 3, { campo: Campo; rotulo: string; ajuda: string; linhas: number }[]> = {
  1: [{ campo: "mensagem_equipe", rotulo: "Mensagem para o grupo da equipe", ajuda: "Quatro linhas curtas: quando, quem tem, chegada e conta.", linhas: 5 }],
  2: [
    { campo: "cartaz_titulo", rotulo: "Título do aviso da entrada", ajuda: "Até 6 palavras, sem falar em desconto. Todo mundo lê.", linhas: 1 },
    { campo: "cartaz_linha", rotulo: "Linha do aviso da entrada", ajuda: "Quem recebeu a mensagem fala na chegada ou faz check-in pelo QR.", linhas: 2 },
  ],
  3: [{ campo: "script_garcom", rotulo: "Frase da hora da conta", ajuda: "Só para quem a tela confirmou. Termine perguntando se pode aplicar.", linhas: 3 }],
};

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function KitAtivacao({ itens }: { itens: ItemKit[] }) {
  const router = useRouter();
  const [sel, setSel] = useState(0);
  const item = itens[Math.min(sel, itens.length - 1)];
  const kit = item?.kit;

  const [aviso, setAviso] = useState<string | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const [falhaModelo, setFalhaModelo] = useState<string | null>(null);
  const [editando, setEditando] = useState<{ passo: 1 | 2 | 3; valores: Record<Campo, string> } | null>(null);
  const [errosEdicao, setErrosEdicao] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  // Requisição própria, separada da proposta do planejador: o limite por minuto do
  // plano gratuito não derruba as duas juntas.
  async function escreverComModelo() {
    if (!item || escrevendo) return;
    setEscrevendo(true);
    setFalhaModelo(null);
    try {
      const r = await fetch(`/api/kits/${item.campanhaId}/escrever`, { method: "POST" });
      const j = (await r.json()) as { ok: boolean; erro?: string };
      if (!j.ok) setFalhaModelo(j.erro ?? "O modelo não respondeu.");
      else router.refresh();
    } catch {
      setFalhaModelo("Sem conexão. Tente de novo.");
    } finally {
      setEscrevendo(false);
    }
  }

  function abrirEdicao(passo: 1 | 2 | 3) {
    if (!kit) return;
    setErrosEdicao([]);
    setEditando({
      passo,
      valores: {
        script_garcom: mostrarMarcador(kit.script_garcom).replace("[nome do cliente], ", ""),
        mensagem_equipe: kit.mensagem_equipe,
        cartaz_titulo: kit.cartaz_titulo,
        cartaz_linha: kit.cartaz_linha,
      },
    });
  }

  // O servidor confere os quatro textos com as mesmas regras do texto da IA.
  async function salvarEdicao() {
    if (!item || !editando || salvando) return;
    setSalvando(true);
    setErrosEdicao([]);
    try {
      const r = await fetch(`/api/kits/${item.campanhaId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(editando.valores),
      });
      const j = (await r.json()) as { ok: boolean; erros?: string[] };
      if (!j.ok) setErrosEdicao(j.erros ?? ["Não deu para salvar."]);
      else {
        setEditando(null);
        router.refresh();
      }
    } catch {
      setErrosEdicao(["Sem conexão. Tente de novo."]);
    } finally {
      setSalvando(false);
    }
  }

  async function copiarMensagem() {
    if (!kit) return;
    const ok = await copiar(kit.mensagem_equipe);
    if (!ok) return setAviso("Não consegui copiar. Selecione o texto e copie à mão.");
    await fetch(`/api/kits/${item.campanhaId}/entregue`, { method: "POST" }).catch(() => null);
    setAviso("Mensagem copiada. Cole no grupo da equipe.");
    router.refresh();
    setTimeout(() => setAviso(null), 2500);
  }

  if (!item) return null;

  const feitos = kit ? Number(!!kit.entregue_em) + Number(!!kit.impresso_em) : 0;
  const origem = !kit ? "" : kit.modelo === "dono" ? "escritos por você" : kit.modelo ? "escritos pela IA" : "texto padrão";

  // Função de renderização, não componente: um componente declarado aqui dentro remontaria a cada
  // tecla e o campo perderia o foco.
  function edicao(passo: 1 | 2 | 3) {
    if (!editando || editando.passo !== passo) return null;
    return (
      <div className="kit-edicao">
        {CAMPOS_DO_PASSO[passo].map(({ campo, rotulo, ajuda, linhas }) => (
          <label key={campo} className="campo">
            {rotulo}
            <textarea
              rows={linhas}
              value={editando.valores[campo]}
              onChange={(e) => setEditando({ ...editando, valores: { ...editando.valores, [campo]: e.target.value } })}
            />
            <small className="legenda">{ajuda}</small>
          </label>
        ))}
        {errosEdicao.length > 0 && (
          <ul className="aviso kit-erros">
            {errosEdicao.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <div className="kit-acoes">
          <button type="button" className="botao primario" onClick={salvarEdicao} disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
          <button type="button" className="botao" onClick={() => setEditando(null)} disabled={salvando}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="kit">
      <div className="kit-topo">
        <div>
          <h2 id="t-kit">Preparar a campanha</h2>
          <p className="legenda">
            {item.beneficio} · só para quem recebeu a oferta
          </p>
        </div>
        {itens.length > 1 && (
          <label className="kit-seletor">
            <span className="so-leitor">Campanha</span>
            <select value={sel} onChange={(e) => (setSel(Number(e.target.value)), setEditando(null))}>
              {itens.map((it, i) => (
                <option key={it.campanhaId} value={i}>
                  {it.rotulo}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {!kit ? (
        <div className="aviso">
          <p>Esta campanha ficou sem textos: o texto padrão não foi gravado.</p>
          <button type="button" className="botao" onClick={escreverComModelo} disabled={escrevendo}>
            {escrevendo ? "Escrevendo…" : "Escrever com IA"}
          </button>
          {falhaModelo && <p>{falhaModelo}</p>}
        </div>
      ) : (
        <>
          <p className="kit-progresso">
            <span className="kit-pontos" aria-hidden="true">
              <i className={kit.entregue_em ? "feito" : ""} />
              <i className={kit.impresso_em ? "feito" : ""} />
            </span>
            Pronto: <b>{feitos} de 2</b> passos {feitos === 2 && <span className="verde">· campanha preparada</span>}
          </p>

          <ol className="kit-passos">
            <li className={`kit-passo ${kit.entregue_em ? "kit-passo-feito" : ""}`}>
              <header>
                <span className="kit-num">1</span>
                <div>
                  <h3>Avisar a equipe</h3>
                  <p className="legenda">Mande no grupo na véspera e leia o recado antes do turno.</p>
                </div>
                <span className={`selo ${kit.entregue_em ? "selo-resgatado" : ""}`}>
                  {kit.entregue_em ? `feito ${dataHora.format(new Date(kit.entregue_em))}` : "falta"}
                </span>
              </header>
              <p className="kit-mensagem">{kit.mensagem_equipe}</p>
              <div className="kit-acoes">
                <button type="button" className="botao primario" onClick={copiarMensagem}>
                  {kit.entregue_em ? "Copiar de novo" : "Copiar mensagem"}
                </button>
                <button type="button" className="link" onClick={() => abrirEdicao(1)}>
                  Mudar o texto
                </button>
                {aviso && (
                  <span className="legenda" role="status">
                    {aviso}
                  </span>
                )}
              </div>
              {edicao(1)}
              <div className="kit-recado">
                <b>Recado para ler em voz alta antes do turno · cerca de {segundosDeFala(item.recado)} s</b>
                <p>{item.recado}</p>
              </div>
              <details className="cola cola-kit">
                <summary>Ver a cola do garçom · {item.cola.length} dúvidas da mesa</summary>
                <dl>
                  {item.cola.map((l) => (
                    <div key={l.pergunta}>
                      <dt>{l.pergunta}</dt>
                      <dd>{l.resposta}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </li>

            <li className={`kit-passo ${kit.impresso_em ? "kit-passo-feito" : ""}`}>
              <header>
                <span className="kit-num">2</span>
                <div>
                  <h3>Imprimir para o salão</h3>
                  <p className="legenda">Aviso para a entrada e a folha da equipe, com o recado e a cola.</p>
                </div>
                <span className={`selo ${kit.impresso_em ? "selo-resgatado" : ""}`}>
                  {kit.impresso_em ? `feito ${dataHora.format(new Date(kit.impresso_em))}` : "falta"}
                </span>
              </header>
              <div className="kit-cartaz">
                <strong>{kit.cartaz_titulo}</strong>
                <span>{kit.cartaz_linha}</span>
              </div>
              <div className="kit-acoes">
                <a className="botao primario" href={`/dono/kit/${item.campanhaId}/imprimir`}>
                  Imprimir material
                </a>
                <button type="button" className="link" onClick={() => abrirEdicao(2)}>
                  Mudar o texto do aviso
                </button>
              </div>
              {edicao(2)}
              <p className="legenda">
                Os displays com o QR de cada mesa não mudam por campanha: <a href="/dono/salao/imprimir">imprima uma vez</a>.
              </p>
            </li>

            <li className="kit-passo kit-passo-info">
              <header>
                <span className="kit-num">3</span>
                <div>
                  <h3>Na hora da conta</h3>
                  <p className="legenda">Já aparece na tela do salão, só para quem tem a oferta. Nada a fazer aqui.</p>
                </div>
              </header>
              <blockquote className="kit-script">{mostrarMarcador(kit.script_garcom)}</blockquote>
              <div className="kit-acoes">
                <span className="legenda">cerca de {segundosDeFala(kit.script_garcom)} s de fala</span>
                <button type="button" className="link" onClick={() => abrirEdicao(3)}>
                  Mudar o texto
                </button>
              </div>
              {edicao(3)}
            </li>
          </ol>

          <footer className="kit-rodape">
            <span className="legenda">Textos {origem}. O código confere cada um: valor da campanha, nada de “para todos”.</span>
            <button type="button" className="botao botao-ia" onClick={escreverComModelo} disabled={escrevendo}>
              {escrevendo ? "Escrevendo…" : "Escrever outra versão com IA"}
            </button>
          </footer>
          {falhaModelo && <p className="aviso kit-falha">{falhaModelo}</p>}
          {kit.substituido && (
            <p className="legenda kit-falha">O texto anterior não seguia as regras atuais. Mostrando o texto padrão.</p>
          )}
        </>
      )}
    </div>
  );
}
