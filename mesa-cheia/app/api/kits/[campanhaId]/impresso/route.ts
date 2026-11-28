import { NextResponse } from "next/server";
import { marcarKitImpresso } from "@/lib/kit";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";

/** O dono abriu a impressão do material da campanha: o passo "Imprimir" conta como feito. */
export async function POST(_req: Request, { params }: { params: Promise<{ campanhaId: string }> }) {
  try {
    const { campanhaId } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(campanhaId)) return NextResponse.json({ ok: false, erro: "Campanha inválida." }, { status: 400 });
    await marcarKitImpresso(campanhaId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ ok: false, erro: mensagem }, { status });
  }
}
