"use client";

export function BotaoImprimir() {
  return (
    <button type="button" className="botao primario" onClick={() => window.print()}>
      Imprimir
    </button>
  );
}
