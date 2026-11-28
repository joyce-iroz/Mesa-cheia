import { NextResponse } from "next/server";
import { escreverResumo } from "@/lib/resumo";
import { descreverErro } from "@/lib/erros";

export const dynamic = "force-dynamic";
export const maxDuration = 40;

/** "Escrever com IA" no resumo do dia. Só quando o dono clica. */
export async function POST() {
  try {
    return NextResponse.json(await escreverResumo());
  } catch (e) {
    const { status, mensagem } = descreverErro(e);
    return NextResponse.json({ erro: mensagem }, { status });
  }
}
