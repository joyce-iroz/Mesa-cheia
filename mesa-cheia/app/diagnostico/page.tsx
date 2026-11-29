import Link from "next/link";
import { Marca } from "@/components/Marca";
import { Diagnostico } from "@/components/Diagnostico";

export const metadata = { title: "Mesas vazias no seu salão · iFood Comer Fora" };

/**
 * Página de captação de restaurantes. Ordem: a dor e quem está por trás (iFood), a conta
 * com o que o dono sabe, como funciona na prática, o que garante e o contato com o próximo
 * passo concreto. Texto simples: clientes e reais, nunca "cadeiras-hora".
 */
export default function PaginaDiagnostico() {
  return (
    <>
      <header className="barra">
        <div className="barra-conteudo">
          <Marca />
          <nav className="papeis-nav" aria-label="Navegação">
            <Link href="/">Ver a demonstração</Link>
          </nav>
        </div>
      </header>
      <main className="pagina diagnostico">
        <section className="diag-promessa" aria-labelledby="t-promessa">
          <span className="como-selo">iFood Comer Fora · para restaurantes</span>
          <h1 id="t-promessa">
            Seu salão fica vazio na terça? <span className="vermelho">O iFood leva cliente para a mesa.</span>
          </h1>
          <p>
            Quem já pede o seu delivery, ou pede comida como a sua perto daqui, recebe no iFood um convite para comer no seu
            salão, no horário em que sobra lugar. Você decide quanto pode gastar em desconto.
          </p>
          <a className="botao primario diag-cta" href="#simulacao">
            Ver quanto meu salão deixa na mesa
          </a>
        </section>

        <Diagnostico
          meio={
            <>
              <section className="como-funciona" aria-labelledby="t-como">
                <div className="como-cabeca">
                  <h2 id="t-como">Como funciona na prática</h2>
                  <p>Nada para instalar. O app do Mesa Cheia roda no celular do garçom e no seu.</p>
                </div>
                <ol className="como-passos">
                  <li>
                    <span className="como-num" aria-hidden="true">1</span>
                    <b>Você põe o limite</b>
                    <p>Quanto pode gastar em desconto no mês e o máximo por conta. Nada passa disso, e o desconto sai do seu caixa.</p>
                  </li>
                  <li>
                    <span className="como-num" aria-hidden="true">2</span>
                    <b>O iFood convida no horário vazio</b>
                    <p>A oferta vai para quem já pede no iFood e nunca sentou no seu salão. Quem já vinha naquele horário não recebe.</p>
                  </li>
                  <li>
                    <span className="como-num" aria-hidden="true">3</span>
                    <b>O desconto entra na conta</b>
                    <p>
                      O cliente faz check-in pelo QR da mesa ou fala o celular ao garçom. Na conta, a tela já mostra o desconto e o
                      que dizer. Se o horário encher, a campanha para sozinha.
                    </p>
                  </li>
                </ol>
                <p className="como-aviso">
                  <b>O que você faz:</b> imprime os displays com QR das mesas uma vez e manda no grupo da equipe a mensagem que o
                  app já escreve.
                </p>
              </section>

              <section className="diag-garantias" aria-label="O que garantimos">
                <div>
                  <b>Você paga pelo cliente novo</b>
                  <p>Quem já vinha naquele horário não conta. Depois do mês de teste, a tarifa é só sobre cliente novo.</p>
                </div>
                <div>
                  <b>O resultado é medido</b>
                  <p>Parte dos clientes não recebe a oferta, por sorteio. A diferença entre os dois grupos é o que a campanha trouxe.</p>
                </div>
                <div>
                  <b>O cupom funciona na conta</b>
                  <p>A mesa abre com a oferta garantida. O garçom não precisa lembrar de nada nem chamar o gerente.</p>
                </div>
              </section>
            </>
          }
        />
      </main>
    </>
  );
}
