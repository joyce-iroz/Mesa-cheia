"use client";

/** Imprime a página. Com campanha, registra que o material dela foi impresso (passo do kit). */
export function BotaoImprimir({ campanhaId }: { campanhaId?: string }) {
  return (
    <button
      type="button"
      className="botao primario"
      onClick={() => {
        if (campanhaId) fetch(`/api/kits/${campanhaId}/impresso`, { method: "POST" }).catch(() => null);
        window.print();
      }}
    >
      Imprimir
    </button>
  );
}
