import { NextResponse } from "next/server";
import { detalharComanda } from "@/lib/comanda";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";

/** Na conta: a comanda e a oferta do cliente, relida no banco. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return NextResponse.json(await detalharComanda(id));
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ erro: mensagem }, { status });
  }
}
