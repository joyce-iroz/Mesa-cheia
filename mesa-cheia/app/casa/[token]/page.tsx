import { notFound } from "next/navigation";
import { SeguirCasa } from "@/components/SeguirCasa";
import { mesaDoToken } from "@/lib/casa";
import { carregarRestaurante } from "@/lib/dados";

export const dynamic = "force-dynamic";
export const metadata = { title: "Siga a casa · iFood Comer Fora", robots: { index: false, follow: false } };

/** Para onde o QR da mesa leva. Simula a página da casa no iFood Comer Fora; nenhum dado pessoal aparece. */
export default async function PaginaCasa({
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
  const r = await carregarRestaurante();
  const escaneamento = typeof e === "string" && /^[0-9a-f-]{36}$/i.test(e) ? e : null;

  return (
    <main className="oferta-pagina">
      <p className="oferta-simulacao">
        Simulação: no produto, o código abre a página desta casa no app do iFood, na aba Comer Fora.
      </p>
      <p className="oferta-origem">iFood · Comer Fora</p>
      <section className="oferta-cartao">
        <span className="oferta-casa">
          {r.nome} · mesa {mesa}
        </span>
        <h1>Siga a casa</h1>
        <p className="oferta-quando">
          Receba no iFood convites de {r.nome} para voltar nos horários mais tranquilos, com mesa garantida.
        </p>
        <SeguirCasa token={token} escaneamento={escaneamento} restaurante={r.nome} />
      </section>
      <p className="legenda oferta-rodape">
        Recebeu uma mensagem do iFood para hoje? Diga seu celular ao garçom: ele abre a sua comanda.
      </p>
    </main>
  );
}
