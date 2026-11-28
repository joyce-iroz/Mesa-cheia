import { NextResponse } from "next/server";
import { registrarConsentimento } from "@/lib/comanda";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";

/** Telefone novo aceitou receber ofertas do Comer Fora: entra na base. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { telefone } = (await req.json().catch(() => ({}))) as { telefone?: unknown };
    return NextResponse.json({ comanda: await registrarConsentimento(id, telefone) });
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ erro: mensagem }, { status });
  }
}
