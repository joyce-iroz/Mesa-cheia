import { NextResponse } from "next/server";
import { fecharComanda } from "@/lib/comanda";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";

/** Fecha a conta da mesa. Idempotente: fechar de novo devolve o mesmo fechamento. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { valor_conta, pessoas, sem_desconto } = (await req.json().catch(() => ({}))) as {
      valor_conta?: unknown;
      pessoas?: unknown;
      sem_desconto?: unknown;
    };
    const r = await fecharComanda(id, valor_conta, pessoas, sem_desconto === true);
    return NextResponse.json(r, { status: r.ok ? 200 : 409 });
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ ok: false, mensagem }, { status });
  }
}
