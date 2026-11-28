import { createHmac } from "node:crypto";
import { normalizarTelefone } from "./telefone";

/**
 * Segredo do HMAC. Telefone brasileiro tem poucas combinações: sha256 puro se reverte por força
 * bruta em minutos; com HMAC, sem o segredo não há como montar a tabela. Sem a variável, a demo
 * usa um segredo fixo (o script check:seed roda sem .env). Em produção, defina TELEFONE_SEGREDO.
 * Trocar o segredo muda todos os hashes: rode "Resetar demo" depois.
 */
const SEGREDO = process.env.TELEFONE_SEGREDO?.trim() || "mesa-cheia-demo-segredo-fixo";

/** HMAC-SHA256 hex do telefone normalizado (só dígitos, com DDI 55). Seed e salão usam esta mesma função. */
export function hashTelefone(telefone: string): string {
  return createHmac("sha256", SEGREDO).update(normalizarTelefone(telefone)).digest("hex");
}

/**
 * Token do QR de uma mesa: fixo (mesmo restaurante e mesa dão o mesmo token, inclusive depois
 * do reset, para o papel impresso continuar valendo) e impossível de adivinhar sem o segredo.
 */
export function tokenDaMesa(restauranteId: string, mesa: number): string {
  return createHmac("sha256", SEGREDO).update(`mesa:${restauranteId}:${mesa}`).digest("hex").slice(0, 24);
}
