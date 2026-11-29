import { BotaoImprimir } from "./BotaoImprimir";
import type { MaterialCampanha, MaterialMesas } from "@/lib/material";

// Folhas A4 para imprimir. Recebem os dados prontos (sem banco), para dar para testar a impressão.

/** Material da campanha: aviso da entrada, recado do turno e cola do garçom (as principais). */
export function MaterialDaCampanha({ m, campanhaId }: { m: MaterialCampanha; campanhaId: string }) {
  const { kit } = m;
  return (
    <main className="material">
      <header className="material-barra nao-imprimir">
        <div>
          <a href="/dono?aba=campanhas">← Voltar</a>
          <h1>Material da campanha</h1>
          <p className="legenda">
            {m.janela} · {m.beneficio}. Duas folhas: o aviso para a entrada e a folha da equipe (recado do turno e cola). Os
            displays com QR das mesas são fixos: <a href="/dono/salao/imprimir">imprima uma vez</a>.
          </p>
        </div>
        <BotaoImprimir campanhaId={campanhaId} />
      </header>

      <section className="folha folha-aviso">
        <p className="folha-selo">iFood · Comer Fora</p>
        <h2>{kit.cartaz_titulo}</h2>
        <p className="folha-aviso-linha">{kit.cartaz_linha}</p>
        <p className="folha-rodape">{m.restaurante} · aviso para a entrada</p>
      </section>

      <section className="folha folha-cola">
        <p className="folha-selo">Só para a equipe · {m.restaurante}</p>
        <h2>Antes do turno · {m.janela}</h2>
        <div className="recado-turno">
          <b>Recado para ler em voz alta (30 s)</b>
          <p>{m.recado}</p>
        </div>
        <p className="cola-campanha">
          <b>{m.beneficio}</b> só para quem recebeu a oferta · {m.validade}
        </p>
        <p className="cola-script">
          <b>Na conta, o app mostra esta frase:</b> “{kit.script_garcom}”
        </p>
        <h3 className="cola-titulo">Se o cliente perguntar</h3>
        <dl className="cola-folha">
          {m.cola
            .filter((l) => l.principal)
            .map((l) => (
              <div key={l.pergunta}>
                <dt>{l.pergunta}</dt>
                <dd>{l.resposta}</dd>
              </div>
            ))}
        </dl>
        <div className="adesivo-caixa">
          <b>Para o caixa · Comer Fora</b>
          <span>O desconto sai no app Mesa Cheia, ao fechar a mesa. Não passa pela maquininha: cobre o valor de “Cobrar”.</span>
        </div>
      </section>
    </main>
  );
}

/** Material fixo do salão: um display por mesa, com o QR do cardápio (e do check-in) daquela mesa. Imprime uma vez. */
export function MaterialDasMesas({ m }: { m: MaterialMesas }) {
  const grupos: (typeof m.mesas)[] = [];
  for (let i = 0; i < m.mesas.length; i += 4) grupos.push(m.mesas.slice(i, i + 4));
  return (
    <main className="material">
      <header className="material-barra nao-imprimir">
        <div>
          <a href="/dono?aba=configurar">← Voltar</a>
          <h1>Displays das mesas</h1>
          <p className="legenda">
            {m.mesas.length} mesas, cada uma com o QR dela: abre o cardápio, e quem recebeu oferta faz check-in na mesma tela. Imprima uma vez e deixe na mesa: o QR não muda de
            campanha para campanha nem depois de resetar a demo. Imprima a partir do endereço oficial: o QR aponta para{" "}
            <b>{m.host}</b>.
          </p>
        </div>
        <BotaoImprimir />
      </header>
      {grupos.map((g, i) => (
        <section key={i} className="folha folha-displays">
          {g.map((d) => (
            <article key={d.mesa} className="display">
              <p className="folha-selo">iFood · Comer Fora</p>
              <h3>{m.titulo}</h3>
              <div className="display-qr" dangerouslySetInnerHTML={{ __html: d.svg }} />
              <p className="display-linha">{m.linha}</p>
              <p className="display-mesa">
                Mesa <b>{d.mesa}</b>
              </p>
            </article>
          ))}
        </section>
      ))}
    </main>
  );
}
