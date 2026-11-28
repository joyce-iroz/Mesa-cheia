import { NextResponse } from "next/server";
import { ehVisitaDeVerdade, mesaDoToken, registrarEscaneamento } from "@/lib/casa";

export const dynamic = "force-dynamic";

/**
 * O QR impresso na mesa aponta para cá. Conta o escaneamento (só mesa e hora; prévia de link e
 * robôs não contam) e leva ao check-in da mesa. Nunca falha para quem escaneou: sem banco, segue sem contar.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const mesa = mesaDoToken(token);
  if (mesa === null) return NextResponse.redirect(new URL("/", req.url), 303);
  let destino = `/checkin/${token}`;
  if (ehVisitaDeVerdade(req.headers)) {
    try {
      destino += `?e=${await registrarEscaneamento(mesa)}`;
    } catch (e) {
      console.error(`[qr] escaneamento da mesa ${mesa} não gravado: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const r = NextResponse.redirect(new URL(destino, req.url), 303);
  r.headers.set("cache-control", "no-store");
  return r;
}
