import { notFound } from "next/navigation";
import { MaterialDaCampanha } from "@/components/MaterialSalao";
import { carregarMaterialCampanha } from "@/lib/material";

export const dynamic = "force-dynamic";
export const metadata = { title: "Material da campanha · Mesa Cheia", robots: { index: false, follow: false } };

/** Aviso da entrada e folha da equipe (recado do turno e cola), em A4 com @media print. */
export default async function ImprimirCampanha({ params }: { params: Promise<{ campanhaId: string }> }) {
  const { campanhaId } = await params;
  const m = await carregarMaterialCampanha(campanhaId);
  if (!m) notFound();
  return <MaterialDaCampanha m={m} campanhaId={campanhaId} />;
}
