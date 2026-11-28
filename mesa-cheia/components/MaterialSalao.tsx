import { BotaoImprimir } from "./BotaoImprimir";
import type { Material } from "@/lib/material";

/** As folhas do material do salão. Recebe os dados prontos (sem banco), para dar para testar a impressão. */
export function MaterialSalao({ m }: { m: Material }) {
  const { kit } = m;
  const grupos: (typeof m.mesas)[] = [];
  for (let i = 0; i < m.mesas.length; i += 4) grupos.push(m.mesas.slice(i, i + 4));

  return (
    <main className="material">
      <header className="material-barra nao-imprimir">
        <div>
          <a href="/dono?aba=campanhas">← Voltar</a>
          <h1>Material do salão</h1>
          <p className="legenda">
            {m.janela} · {m.beneficio} · {m.mesas.length} mesas. Imprima a partir do endereço oficial do app: o QR aponta para{" "}
            <b>{m.host}</b>.
          </p>
        </div>
        <BotaoImprimir />
      </header>

      <section className="folha folha-aviso">
        <p className="folha-selo">iFood · Comer Fora</p>
        <h2>{kit.cartaz_titulo}</h2>
        <p className="folha-aviso-linha">{kit.cartaz_linha}</p>
        <p className="folha-rodape">{m.restaurante} · aviso para a entrada</p>
      </section>

      {grupos.map((g, i) => (
        <section key={i} className="folha folha-displays">
          {g.map((d) => (
            <article key={d.mesa} className="display">
              <p className="folha-selo">iFood · Comer Fora</p>
              <h3>{kit.display_titulo}</h3>
              <div className="display-qr" dangerouslySetInnerHTML={{ __html: d.svg }} />
              <p className="display-linha">{kit.display_linha}</p>
              <p className="display-mesa">
                Mesa <b>{d.mesa}</b>
              </p>
            </article>
          ))}
        </section>
      ))}

      <section className="folha folha-cola">
        <p className="folha-selo">Só para a equipe · {m.restaurante}</p>
        <h2>Cola do garçom</h2>
        <p className="cola-campanha">
          <b>{m.beneficio}</b> só para quem recebeu a oferta · {m.validade}
        </p>
        <ol className="cola-passos">
          <li>
            <b>Chegada:</b> cliente disse que recebeu a mensagem? Abra a comanda da mesa com o celular dele e leia a frase da
            tela.
          </li>
          <li>
            <b>Conta:</b> em “Comandas”, toque na mesa, digite a conta e leia: “{kit.script_garcom}”
          </li>
          <li>
            <b>Só tem desconto quem aparece na tela.</b> Para quem não aparece, a tela mostra o que dizer.
          </li>
        </ol>
        <dl className="cola-folha">
          {m.cola.map((l) => (
            <div key={l.pergunta}>
              <dt>{l.pergunta}</dt>
              <dd>{l.resposta}</dd>
            </div>
          ))}
        </dl>
        <div className="adesivo-caixa">
          <b>Para o caixa · Comer Fora</b>
          <span>O desconto sai na conta, ao fechar a comanda na tela do salão. Não passa pela maquininha: cobre o valor de “Cobrar”.</span>
        </div>
      </section>
    </main>
  );
}
