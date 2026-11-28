import { NextResponse } from "next/server";
import { abrirComanda, listarComandasAbertas } from "@/lib/comanda";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";

/** Comandas abertas no salão agora, por mesa. */
export async function GET() {
  try {
    return NextResponse.json({ comandas: await listarComandasAbertas() });
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ erro: mensagem }, { status });
  }
}

/** Abre a comanda da mesa pelo celular. Telefone no corpo do POST, nunca em URL. */
export async function POST(req: Request) {
  try {
    const { telefone, mesa } = (await req.json().catch(() => ({}))) as { telefone?: unknown; mesa?: unknown };
    return NextResponse.json(await abrirComanda(telefone, mesa));
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ erro: mensagem }, { status });
  }
}
