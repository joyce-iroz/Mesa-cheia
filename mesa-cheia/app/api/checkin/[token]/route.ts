import { NextResponse } from "next/server";
import { fazerCheckin } from "@/lib/casa";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";

/** Check-in pelo QR da mesa: abre a comanda da mesa. Telefone no corpo, nunca na URL. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const { escaneamento, telefone } = (await req.json().catch(() => ({}))) as { escaneamento?: unknown; telefone?: unknown };
    return NextResponse.json(await fazerCheckin(token, escaneamento, telefone));
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ erro: mensagem }, { status });
  }
}
