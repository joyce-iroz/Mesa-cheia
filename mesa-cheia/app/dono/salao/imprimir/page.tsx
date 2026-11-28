import { MaterialDasMesas } from "@/components/MaterialSalao";
import { carregarMaterialMesas } from "@/lib/material";

export const dynamic = "force-dynamic";
export const metadata = { title: "Displays das mesas · Mesa Cheia", robots: { index: false, follow: false } };

/** Material fixo do salão: um display por mesa com o QR de check-in. Imprime uma vez. */
export default async function ImprimirMesas() {
  return <MaterialDasMesas m={await carregarMaterialMesas()} />;
}
