// Cola do garçom: as dúvidas que o cliente faz na mesa, com a resposta da regra. Puro.
// Sem IA, de propósito: reescrever uma regra é reinterpretá-la, e o garçom aplica o que leu.
// Cada resposta sai dos dados da campanha e das regras do restaurante, e termina no que fazer.

export type LinhaCola = { pergunta: string; resposta: string };

/** A oferta não soma com outra promoção da casa. Regra da demo, fixa em código. */
export const SOMA_COM_PROMOCOES = false;

export function colaDeRegras(c: {
  beneficio: string; // "15% de desconto, até R$ 30"
  validade: string; // "ter 01/12, 18h–23h"
  horaFim: string; // "23h"
  descontoMax: number; // % da conta
}): LinhaCola[] {
  return [
    {
      pergunta: "Vale para a mesa toda?",
      resposta: `Entra na conta da mesa: ${c.beneficio}, no máximo ${fmt(c.descontoMax)}% da conta. É um desconto por conta.`,
    },
    {
      pergunta: "Dois da mesa receberam. Dá para somar?",
      resposta: "Não. É um por conta: a comanda abre com o celular de um deles. O outro guarda o dele para outra visita, se ainda valer.",
    },
    {
      pergunta: "Vamos dividir a conta.",
      resposta: "Feche a comanda com a conta inteira; o desconto entra uma vez. Depois divida o valor de \"Cobrar\".",
    },
    {
      pergunta: "Vale com o rodízio ou outra promoção?",
      resposta: SOMA_COM_PROMOCOES
        ? "Vale junto com as promoções da casa."
        : "Não soma com outra promoção da casa. Se o cliente preferir a outra, toque em \"Fechar sem o desconto\".",
    },
    {
      pergunta: "Vale na bebida? E nos 10% do serviço?",
      resposta: "Vale sobre a conta, bebida incluída. Digite o valor sem os 10% do serviço; o serviço é calculado depois.",
    },
    {
      pergunta: "Posso usar em outro dia?",
      resposta: `Só ${c.validade}. Fora disso a tela não mostra a oferta.`,
    },
    {
      pergunta: "Cheguei quase no fim do horário.",
      resposta: `Com a comanda aberta com a oferta, a mesa está garantida. Feche a conta até ${c.horaFim} para o desconto entrar.`,
    },
    {
      pergunta: "Fiz check-in pelo QR da mesa. E agora?",
      resposta: "A mesa já aparece em \"Comandas\", com a oferta garantida se ele tiver uma. Na conta, toque na mesa e aplique.",
    },
    {
      pergunta: "Esqueci o celular / troquei de número.",
      resposta: "A oferta está no número que recebeu a mensagem. Digite esse número; sem ele a tela não acha a oferta.",
    },
    {
      pergunta: "Não aparece na maquininha nem no app.",
      resposta: "Não é para aparecer. O desconto sai aqui, ao fechar a comanda. Passe na maquininha o valor de \"Cobrar\".",
    },
    {
      pergunta: "Já usei semana passada. Vale de novo?",
      resposta: "Cada oferta vale uma vez. Se a tela disser \"já usado\", leia a fala que aparece.",
    },
  ];
}

const fmt = (n: number) => String(n).replace(".", ",");
