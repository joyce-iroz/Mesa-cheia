import { NextResponse } from "next/server";
import { seguirCasa } from "@/lib/casa";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";

/** Quem escaneou o QR da mesa aceitou receber os convites da casa. Telefone no corpo, nunca na URL. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const { escaneamento, telefone, aceite } = (await req.json().catch(() => ({}))) as {
      escaneamento?: unknown;
      telefone?: unknown;
      aceite?: unknown;
    };
    return NextResponse.json(await seguirCasa(token, escaneamento, telefone, aceite));
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ ok: false, erro: mensagem }, { status });
  }
}
