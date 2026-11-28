import "server-only";
import { headers } from "next/headers";

/**
 * Endereço público do app, para links que saem da tela (QR impresso, QR da oferta). Vem do host
 * da requisição: imprima o material a partir do domínio de produção, não de um preview.
 */
export async function urlBase(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}
