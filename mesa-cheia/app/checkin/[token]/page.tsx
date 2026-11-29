import { notFound } from "next/navigation";
import { CheckinMesa } from "@/components/CheckinMesa";
import { contasDeTeste, mesaDoToken } from "@/lib/casa";
import { carregarRestaurante } from "@/lib/dados";
import { CARDAPIO_DEMO } from "@/lib/cardapio";
import { formatarMoeda } from "@/lib/dominio";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cardápio · iFood Comer Fora", robots: { index: false, follow: false } };

/**
 * Para onde o QR da mesa leva: o cardápio da casa, com o check-in pelo iFood no topo. Todo mundo lê o
 * cardápio; quem recebeu oferta faz check-in na mesma tela. Simula o app do iFood; nenhum dado pessoal aparece.
 */
export default async function PaginaCheckin({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { token } = await params;
  const { e } = await searchParams;
  const mesa = mesaDoToken(token);
  if (mesa === null) notFound();
  const [r, contas] = await Promise.all([carregarRestaurante(), contasDeTeste().then((cs) => cs.map(({ token: _token, ...c }) => ({ ...c, token: "" }))).catch(() => [])]);
  const escaneamento = typeof e === "string" && /^[0-9a-f-]{36}$/i.test(e) ? e : null;

  return (
    <main className="oferta-pagina">
      <p className="oferta-simulacao">
        Demonstração: no app do iFood você já entra logado e o check-in é um toque. Aqui você escolhe quem é.
      </p>
      <p className="oferta-origem">iFood · Comer Fora</p>
      <header className="cardapio-topo">
        <span className="oferta-casa">{r.nome}</span>
        <h1>Cardápio · Mesa {mesa}</h1>
      </header>
      <details className="oferta-cartao checkin-chamada">
        <summary>
          <b>Recebeu oferta desta casa no iFood?</b>
          <span>Faça check-in: sua conta abre nesta mesa e a oferta já entra nela.</span>
          <span className="botao-grande primario checkin-abrir">Fazer check-in</span>
        </summary>
        <CheckinMesa token={token} mesa={mesa} escaneamento={escaneamento} contas={contas} />
      </details>
      {CARDAPIO_DEMO.map((s) => (
        <section key={s.titulo} className="cardapio-secao">
          <h2>{s.titulo}</h2>
          <ul>
            {s.itens.map((it) => (
              <li key={it.nome}>
                <div>
                  <b>{it.nome}</b>
                  <small>{it.descricao}</small>
                </div>
                <span className="cardapio-preco">{formatarMoeda(it.preco).replace(/,00$/, "")}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="legenda oferta-rodape">Peça ao garçom. Com check-in, não precisa mostrar nada: ele vê a sua mesa na tela do salão.</p>
    </main>
  );
}
