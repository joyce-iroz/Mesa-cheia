import "server-only";
// Material impresso. Dois tipos, porque têm vida diferente:
// - da campanha (aviso da entrada, recado do turno, cola): muda a cada campanha;
// - fixo do salão (display com o QR de cada mesa): o QR é da mesa, imprime uma vez.
// Nenhum número aqui vem do modelo: textos da IA já validados, o resto é código.
import QRCode from "qrcode";
import { supabaseServidor } from "./supabase/server";
import { COLUNAS_CAMPANHA, carregarRegras, carregarRestaurante, lerCampanha } from "./dados";
import { RESTAURANTE_DEMO_ID, formatarHora, formatarValidade, mesasDoRestaurante } from "./dominio";
import { ocorrencias, textoBeneficio } from "./campanha";
import { carregarKits, kitAtual, type Kit } from "./kit";
import { DISPLAY_FIXO, entradaKit, janelaNatural, recadoDoTurno } from "./kit-regras";
import { colaDeRegras, type LinhaCola } from "./cola";
import { tokenDaMesa } from "./hash";
import { urlBase } from "./url";

export type MaterialCampanha = {
  restaurante: string;
  janela: string;
  beneficio: string;
  validade: string;
  kit: Kit;
  recado: string;
  cola: LinhaCola[];
};

export async function carregarMaterialCampanha(campanhaId: string, restauranteId = RESTAURANTE_DEMO_ID): Promise<MaterialCampanha | null> {
  if (!/^[0-9a-f-]{36}$/i.test(campanhaId)) return null;
  const { data, error } = await supabaseServidor()
    .from("campanhas")
    .select(COLUNAS_CAMPANHA)
    .eq("id", campanhaId)
    .eq("restaurante_id", restauranteId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const c = lerCampanha(data);
  const [r, regras, kits] = await Promise.all([carregarRestaurante(restauranteId), carregarRegras(restauranteId), carregarKits([c.id])]);
  const gravado = kits.get(c.id);
  if (!gravado) return null;
  const beneficio = textoBeneficio(c.tipo, c.valor, c.limite_por_conta);
  const validade = formatarValidade(ocorrencias(c.data_janela, c.semanas), c.hora_inicio, c.hora_fim);
  return {
    restaurante: r.nome,
    janela: janelaNatural(c.dia_semana, c.hora_inicio, c.hora_fim, c.semanas),
    beneficio,
    validade,
    kit: kitAtual(gravado, c, r),
    recado: recadoDoTurno(entradaKit({ nome: r.nome, cozinha: r.cozinha, ticket_medio: r.ticket_medio }, c, beneficio)),
    cola: colaDeRegras({ beneficio, validade, horaFim: formatarHora(c.hora_fim), descontoMax: regras.desconto_max }),
  };
}

export type MaterialMesas = {
  restaurante: string;
  titulo: string;
  linha: string;
  host: string;
  mesas: { mesa: number; url: string; svg: string }[];
};

export async function carregarMaterialMesas(restauranteId = RESTAURANTE_DEMO_ID): Promise<MaterialMesas> {
  const [r, base] = await Promise.all([carregarRestaurante(restauranteId), urlBase()]);
  const mesas = await Promise.all(
    Array.from({ length: mesasDoRestaurante(r.capacidade) }, async (_, i) => {
      const mesa = i + 1;
      const url = `${base}/q/${tokenDaMesa(restauranteId, mesa)}`;
      // Preto no branco, com margem: lê em qualquer câmera e gasta pouca tinta.
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
      return { mesa, url, svg };
    }),
  );
  return { restaurante: r.nome, titulo: DISPLAY_FIXO.titulo, linha: DISPLAY_FIXO.linha, host: base.replace(/^https?:\/\//, ""), mesas };
}
