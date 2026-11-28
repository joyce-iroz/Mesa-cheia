import "server-only";
// Material do salão para imprimir: o que a IA escreveu (já validado) + o que o código decide
// (QR por mesa, cola de regras). Nenhum número aqui vem do modelo.
import QRCode from "qrcode";
import { supabaseServidor } from "./supabase/server";
import { COLUNAS_CAMPANHA, carregarRegras, carregarRestaurante, lerCampanha } from "./dados";
import { RESTAURANTE_DEMO_ID, formatarHora, formatarValidade, mesasDoRestaurante } from "./dominio";
import { ocorrencias, textoBeneficio } from "./campanha";
import { carregarKits, kitAtual, type Kit } from "./kit";
import { janelaNatural } from "./kit-regras";
import { colaDeRegras, type LinhaCola } from "./cola";
import { tokenDaMesa } from "./hash";
import { urlBase } from "./url";

export type Material = {
  restaurante: string;
  janela: string;
  beneficio: string;
  validade: string;
  kit: Kit;
  cola: LinhaCola[];
  mesas: { mesa: number; url: string; svg: string }[];
  host: string;
};

export async function carregarMaterial(campanhaId: string, restauranteId = RESTAURANTE_DEMO_ID): Promise<Material | null> {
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
  const [r, regras, kits, base] = await Promise.all([
    carregarRestaurante(restauranteId),
    carregarRegras(restauranteId),
    carregarKits([c.id]),
    urlBase(),
  ]);
  const gravado = kits.get(c.id);
  if (!gravado) return null;
  const kit = kitAtual(gravado, c, r);
  const beneficio = textoBeneficio(c.tipo, c.valor, c.limite_por_conta);
  const validade = formatarValidade(ocorrencias(c.data_janela, c.semanas), c.hora_inicio, c.hora_fim);

  const mesas = await Promise.all(
    Array.from({ length: mesasDoRestaurante(r.capacidade) }, async (_, i) => {
      const mesa = i + 1;
      const url = `${base}/q/${tokenDaMesa(restauranteId, mesa)}`;
      // Preto no branco, com margem: lê em qualquer câmera e gasta pouca tinta.
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
      return { mesa, url, svg };
    }),
  );

  return {
    restaurante: r.nome,
    janela: janelaNatural(c.dia_semana, c.hora_inicio, c.hora_fim, c.semanas),
    beneficio,
    validade,
    kit,
    cola: colaDeRegras({ beneficio, validade, horaFim: formatarHora(c.hora_fim), descontoMax: regras.desconto_max }),
    mesas,
    host: base.replace(/^https?:\/\//, ""),
  };
}
