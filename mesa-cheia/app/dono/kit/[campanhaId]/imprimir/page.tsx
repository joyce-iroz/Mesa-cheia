import { notFound } from "next/navigation";
import { MaterialSalao } from "@/components/MaterialSalao";
import { carregarMaterial } from "@/lib/material";

export const dynamic = "force-dynamic";
export const metadata = { title: "Material do salão · Mesa Cheia", robots: { index: false, follow: false } };

/**
 * Material do salão em folhas A4: aviso da entrada, um display por mesa com QR próprio e a cola
 * do garçom. HTML com @media print (sem gerar PDF no servidor): o navegador imprime ou salva em PDF.
 */
export default async function ImprimirMaterial({ params }: { params: Promise<{ campanhaId: string }> }) {
  const { campanhaId } = await params;
  const m = await carregarMaterial(campanhaId);
  if (!m) notFound();
  return <MaterialSalao m={m} />;
}
