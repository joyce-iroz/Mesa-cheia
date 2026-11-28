import { notFound } from "next/navigation";
import { CheckinMesa } from "@/components/CheckinMesa";
import { contasDeTeste, mesaDoToken } from "@/lib/casa";
import { carregarRestaurante } from "@/lib/dados";

export const dynamic = "force-dynamic";
export const metadata = { title: "Check-in na mesa · iFood Comer Fora", robots: { index: false, follow: false } };

/** Para onde o QR da mesa leva. Simula a tela de check-in no app do iFood; nenhum dado pessoal aparece. */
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
        Simulação da tela do app do iFood. No produto, você já está logado e o check-in é um toque; aqui, escolha um cliente
        de teste.
      </p>
      <p className="oferta-origem">iFood · Comer Fora</p>
      <section className="oferta-cartao">
        <span className="oferta-casa">{r.nome}</span>
        <h1>Mesa {mesa}</h1>
        <p className="oferta-quando">Faça check-in: sua conta abre nesta mesa e suas ofertas desta casa já entram nela.</p>
        <CheckinMesa token={token} mesa={mesa} escaneamento={escaneamento} contas={contas} />
      </section>
      <p className="legenda oferta-rodape">Não precisa mostrar nada ao garçom: ele vê a sua mesa na tela do salão.</p>
    </main>
  );
}
