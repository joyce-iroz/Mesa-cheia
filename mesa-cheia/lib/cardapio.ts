/**
 * Cardápio da Cantina do Bairro, para o QR da mesa. Dado do restaurante, fixo em código na demo
 * (no produto viria do cadastro da casa). Só para ver: não há pedido pelo QR, porque pedido que não
 * chega ao sistema da cozinha não funciona. Preços em reais.
 */
export type ItemCardapio = { nome: string; descricao: string; preco: number };
export type SecaoCardapio = { titulo: string; itens: ItemCardapio[] };

export const CARDAPIO_DEMO: SecaoCardapio[] = [
  {
    titulo: "Antepastos",
    itens: [
      { nome: "Bruschetta de tomate", descricao: "Pão de fermentação natural, tomate, manjericão e azeite", preco: 32 },
      { nome: "Burrata", descricao: "Com tomates assados e pesto da casa", preco: 58 },
      { nome: "Polpettine", descricao: "Almôndegas ao sugo com parmesão", preco: 39 },
    ],
  },
  {
    titulo: "Massas",
    itens: [
      { nome: "Spaghetti alla carbonara", descricao: "Guanciale, gema, pecorino e pimenta-do-reino", preco: 62 },
      { nome: "Rigatoni ao ragù", descricao: "Ragù de costela cozido por seis horas", preco: 66 },
      { nome: "Nhoque de batata", descricao: "Ao sugo ou na manteiga de sálvia", preco: 54 },
      { nome: "Lasanha da nonna", descricao: "Bolonhesa, bechamel e muçarela gratinada", preco: 64 },
    ],
  },
  {
    titulo: "Pratos principais",
    itens: [
      { nome: "Parmegiana de frango", descricao: "Com spaghetti ao sugo", preco: 68 },
      { nome: "Ossobuco", descricao: "Com risoto de açafrão", preco: 89 },
    ],
  },
  {
    titulo: "Sobremesas",
    itens: [
      { nome: "Tiramisù", descricao: "Receita da casa", preco: 28 },
      { nome: "Panna cotta", descricao: "Com calda de frutas vermelhas", preco: 24 },
    ],
  },
  {
    titulo: "Bebidas",
    itens: [
      { nome: "Água com ou sem gás", descricao: "500 ml", preco: 7 },
      { nome: "Refrigerante", descricao: "Lata", preco: 8 },
      { nome: "Taça de vinho da casa", descricao: "Tinto ou branco", preco: 29 },
    ],
  },
];
