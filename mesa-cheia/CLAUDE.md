# Mesa Cheia

> **REGRA DO PROJETO, VALE PARA TODO O DESENVOLVIMENTO**
>
> "A previsão de ocupação é aritmética sobre dados históricos, nunca um
> modelo. A validação de benefício no fechamento da conta é consulta direta
> ao banco, nunca uma chamada a LLM. A IA só entra para planejar campanhas
> dentro de regras validadas por código e para gerar texto."
>
> Na prática: `lib/ocupacao.ts` faz médias e somas, e assim deve continuar.
> Resgate de benefício é um `select` por `beneficios.codigo` mais checagem de
> `status` e `valido_de`/`valido_ate`. Toda proposta de campanha vinda de IA
> passa por uma função TypeScript que confere `regras` antes de ser gravada ou
> mostrada ao dono; se a função recusar, a campanha não existe.

## Produto

Ferramenta para dono de restaurante encher mesas vazias com benefícios
dirigidos a clientes específicos. Dois usuários:

- o dono, que vê os horários vazios e aprova campanhas;
- o atendente de salão, que abre a comanda da mesa pelo celular do cliente e fecha a
  conta com o desconto.

O Mesa Cheia é um recurso do iFood Comer Fora: o público das campanhas é gente que
já pede no iFood (delivery desta casa ou a mesma cozinha na região) e ainda não vem
ao salão. As telas dizem isso (selo "iFood Comer Fora" na marca, na entrada, no salão
e na página da oferta).

Sem login e sem autenticação. A entrada do app (`/`) é um seletor de papel com
"Sou o dono" (`/dono`) e "Sou o salão" (`/salao`), sob o rótulo "Restaurante
de demonstração · Cantina do Bairro". Abaixo, separado, um bloco para outros
restaurantes ("Tem um restaurante e quer usar o Mesa Cheia?") leva à página de
captação (`/diagnostico`), que tem "Ver a demonstração" de volta.

A demo usa um único restaurante, "Cantina do Bairro" (italiana, 64 lugares,
ticket médio R$ 78, terça a domingo, 11h–15h e 18h–23h), com id fixo
`RESTAURANTE_DEMO_ID` em `lib/dominio.ts`.

## Estado atual

Feito: schema, seed (`POST /api/reset`), grade de ocupação, criação de
campanha por formulário com emissão de benefícios, tela do salão (consulta por
telefone e resgate), resultado por campanha, painel "Telefones de teste",
editor de regras, planejador de campanhas com IA (três alternativas, editor
restrito ao cardápio, prévia ao vivo), kit de ativação gerado por IA, métricas
de incremental × canibalizado, grupo de controle (efeito medido), projeção de
retorno antes de aprovar, segmento "Pede italiana em outros restaurantes e nunca veio" (`cozinha_similar`) (clientes iFood de
outros restaurantes, anônimos para o restaurante), campanhas de 1 a 4 semanas com
pausa automática por ocupação, cadeiras-hora recuperadas e a página pública de
diagnóstico para captar restaurantes novos (`/diagnostico`, grava em `leads`),
comanda aberta pelo celular (`comandas`), bloco "Para o iFood Comer Fora" no painel,
QR da oferta na aba Demo, material do salão para imprimir (aviso da entrada, display com
QR por mesa, cola do garçom), check-in na mesa pelo QR (a comanda abre sozinha), resumo do
dia para o WhatsApp e proposta gerada logo depois do reset.

A IA entra em três pontos, e nos três só escolhe ou escreve:
1. Planejador: escolhe alternativas dentro de um cardápio calculado em código.
   Ao aprovar, a proposta vai para `criarCampanha`, como o formulário.
2. Kit de ativação: escreve texto (script do garçom, mensagem da equipe,
   aviso da entrada). Nunca número, nunca decisão de dinheiro.
3. Resumo do dia: reescreve o texto fixo para o WhatsApp. Os números vêm do banco e
   `conferirResumo` recusa qualquer número que não esteja nos fatos.
A cola do garçom (dúvidas do cliente na mesa), o recado do turno e o display da mesa não
usam IA: são texto fixo em código.
Nada fora do planejador sabe quem criou a campanha.

## Stack

- Next.js 16 (App Router) + TypeScript, React 19. CSS puro em `app/globals.css`.
- Visual "black": só tema escuro. Cores em variáveis no topo de `globals.css`:
  `--vermelho` (#ff5a4e) para texto de destaque, `--vermelho-cheio` (#d92d20)
  com texto branco para botões e a célula mais vazia, tons escuros de vermelho
  para 30–50% de ocupação, cinzas para acima do mínimo, verde só para resultado
  bom. Fontes do Google Fonts no `layout.tsx`: Space Grotesk (títulos, números),
  Inter (texto), JetBrains Mono (telefones, códigos). Áreas de toque ≥ 44 px.
  Referência visual: canvas https://claude.ai/artifact/RRqWUYvcyMKsoQt6jxycQn
- Supabase (Postgres) via `@supabase/supabase-js`, só no servidor.
- Deploy na Vercel.
- Modelo de linguagem, em `lib/llm.ts`: Groq (padrão da demo, gratuito com
  limite) e xAI (Grok), ambos no formato da OpenAI, ou Gemini. Ordem sem
  `LLM_PROVEDOR`: Groq, xAI, Gemini, o primeiro que tiver chave. O provedor não
  muda nenhuma regra, validação ou fallback. Groq/xAI pedem
  `response_format: json_object`; se o modelo recusar (HTTP 400), pede de novo
  sem ele.
- Variáveis: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e uma
  chave de modelo: `GROQ_API_KEY`, opcional `GROQ_MODEL` (padrão
  `openai/gpt-oss-120b`); ou `XAI_API_KEY` (ou `GROK_API_KEY`), opcional
  `XAI_MODEL` (padrão `grok-4.6`); ou `GEMINI_API_KEY` (ou
  `GOOGLE_GENERATIVE_AI_API_KEY`, `GOOGLE_API_KEY`), opcional `GEMINI_MODEL`
  (padrão `gemini-3.5-flash-lite`). Ver `.env.example`. `GROQ_API_URL`,
  `XAI_API_URL` e `GEMINI_API_URL` existem só para apontar a servidores falsos
  em teste local.

## Comandos

```bash
npm run dev          # servidor local
npm run build        # build de produção (também roda o typecheck)
npm run typecheck
npm run check:seed   # imprime a grade gerada pelo seed, sem banco
```

## Estrutura

```
app/
  page.tsx               seletor de papel
  dono/page.tsx          painel do dono em abas (?aba=hoje|campanhas|resultados|configurar|demo):
                         Hoje = 2 blocos (R$ e clientes) + planejador + grade + 4 indicadores
                         (resgates, preparadas, novos no Comer Fora, cupom honrado) + resumo do
                         dia recolhido; Preparar (id campanhas) = kits; Resultados = cartões de
                         campanha + "Para o iFood" + QR das mesas; Configurar = campanha manual +
                         displays + regras (?dia=&inicio=&fim= vem da grade); Demo = roteiro + bastidores
  salao/page.tsx         salão: "Abrir mesa" (mesa + celular) e "Mesas abertas" (fechar a conta)
  api/reset/route.ts     POST: apaga tudo e popula de novo
  api/ocupacao/route.ts  GET: médias por dia da semana × hora
  api/segmentos/route.ts GET: contagem por segmento + contexto da janela
  api/campanhas/route.ts POST: PropostaCampanha → valida, grava, emite
  api/salao/consultar    POST {telefone}: ativo | nenhum | resgatado
  api/salao/aplicar      POST {beneficio_id, valor_conta}: resgate idempotente
  api/salao/comandas     GET: comandas abertas · POST {telefone, mesa}: abre a comanda
  api/salao/comandas/[id]               GET: comanda + oferta relida no banco
  api/salao/comandas/[id]/fechar        POST {valor_conta, pessoas, sem_desconto?}: fecha, idempotente
  api/salao/comandas/[id]/consentimento POST {telefone}: telefone novo aceitou ofertas
  q/[token]/route.ts     GET: QR impresso da mesa; conta o escaneamento e leva a /checkin/[token]
  checkin/[token]/page.tsx  cardápio da mesa (simula o app do iFood): check-in recolhido no topo ("Tenho uma
                         oferta" ou "Primeira vez aqui") e o cardápio da casa embaixo, só para ver
  api/checkin/[token]    POST {escaneamento, telefone}: abre a comanda da mesa (origem "qr")
  dono/kit/[campanhaId]/imprimir  material da campanha em A4: aviso da entrada e folha da equipe
  dono/salao/imprimir    material fixo: um display "Cardápio" por mesa com o QR (imprime uma vez)
  api/kits/[campanhaId]/impresso  POST: o dono abriu a impressão (passo 2 do kit feito)
  api/resumo             POST: a IA reescreve o resumo do dia (números conferidos)
  api/janelas            GET: janelas candidatas cruas + cardápio enviado ao modelo
  api/planejador         GET: registro de auditoria · POST: gera proposta
  api/planejador/[id]/previa     POST {proposta}: revalida, devolve elegíveis/custo/saldo/bloqueios
  api/planejador/[id]/aprovar    POST {indice, proposta?}: revalida e chama criarCampanha
  api/planejador/[id]/descartar  POST
  api/planejador/diagnostico     GET: qual variável de chave existe + chamada de teste
  api/kits/[campanhaId]/entregue POST: dono copiou a mensagem da equipe
  api/kits/[campanhaId]/escrever POST: o modelo escreve o kit (requisição própria)
  api/regras             GET / PATCH
  api/ocupacao/registrar POST {data, hora, pessoas}: o que um caixa enviaria; confere pausas
  api/leads              POST: restaurante interessado (diagnóstico recalculado no servidor)
  api/oferta/[token]/confirmar  POST: cliente garante a mesa (guarda a vaga)
  oferta/[token]/page.tsx       o que o cliente vê pelo link da oferta
  diagnostico/page.tsx   página pública de diagnóstico para restaurantes novos
components/
  BotaoResetar.tsx, FormCampanha.tsx, Salao.tsx, Planejador.tsx, FormRegras.tsx,
  KitAtivacao.tsx, Diagnostico.tsx,
  CopiarTelefone.tsx, BotaoGarantir.tsx   componentes de cliente
  Info.tsx               ícone "i" com explicação (sem estado)
  Projecao.tsx           quadro de retorno esperado (sem estado)
  Tentativas.tsx         lista de tentativas do modelo (sem estado)
  Marca.tsx              logo com o selo "iFood Comer Fora" (server)
  MaterialSalao.tsx      MaterialDaCampanha e MaterialDasMesas: folhas A4 (dados prontos; testável sem banco)
  QrMesa.tsx             QR do check-in da mesa 7 no roteiro da aba Demo (server, pacote qrcode)
  CheckinMesa.tsx, ResumoDia.tsx, BotaoImprimir.tsx   componentes de cliente
lib/
  supabase/server.ts     cliente com service_role ("server-only")
  dados.ts               leituras no banco, paginar() ("server-only")
  emissao.ts             criarCampanha, contextoDaJanela ("server-only")
  resgate.ts             consultarTelefone, clientePorTelefone, consultarCliente,
                         aplicarBeneficio ("server-only")
  comanda.ts             abrir/listar/detalhar/fechar comanda, consentimento,
                         resumoComandas ("server-only")
  painel.ts              resultado por campanha, telefones de teste ("server-only")
  campanha.ts            PropostaCampanha, regras, desconto, códigos (puro)
  janelas.ts             janelas candidatas (puro)
  planejador-regras.ts   cardápio, validação da saída do modelo, regra fixa (puro)
  planejador.ts          gerar/aprovar/descartar/listar ("server-only")
  llm.ts                 gerarJson para Groq, Grok ou Gemini, diagnóstico ("server-only")
  kit-regras.ts          validação e template do kit, conferência de números (puro)
  kit.ts                 gravarKitTemplate, escreverKitComModelo, carregarKits,
                         marcarKitEntregue ("server-only")
  vagas.ts               situacaoTeto, guardarVaga ("server-only")
  oferta.ts              carregarOferta, confirmarOferta ("server-only")
  copiar.ts              copiar para a área de transferência (navegador)
  numero.ts              lerNumeroBR, formatarNumeroBR, lerCampoNumero (puro)
  projecao.ts            taxas por segmento e projeção de retorno (puro)
  controle.ts            sorteio e medição do grupo de controle (puro)
  diagnostico.ts         conta da página de diagnóstico (puro)
  pausa.ts               verificarPausas, registrarOcupacao ("server-only")
  leads.ts               salvarLead ("server-only")
  seed-historico.ts      campanhas antigas com resgates e controle (puro)
  segmentos.ts           segmentos e visitouNaJanela (puro)
  resultados.ts          métricas por campanha (puro)
  ocupacao.ts            cálculo da grade (puro)
  dominio.ts             constantes, datas, fuso, formatação (puro)
  telefone.ts            normalizar e mascarar telefone (puro, roda no navegador)
  hash.ts                hashTelefone e tokenDaMesa: HMAC com TELEFONE_SEGREDO (node:crypto)
  casa.ts                QR da mesa: mesaDoToken, registrarEscaneamento, fazerCheckin,
                         contasDeTeste, registrarVisitaDoDia, resumoQr ("server-only")
  cardapio.ts            CARDAPIO_DEMO: cardápio fixo da Cantina do Bairro para o QR da mesa (puro)
  cola.ts                colaDeRegras: dúvidas do cliente e a resposta da regra (puro, sem IA)
  material.ts            carregarMaterialCampanha (kit validado, recado, cola) e
                         carregarMaterialMesas (QR por mesa) ("server-only")
  resumo-regras.ts       resumo do dia: template e conferirResumo (puro)
  resumo.ts              fatosDeHoje, escreverResumo ("server-only")
  url.ts                 urlBase: endereço público do app a partir da requisição
  seed.ts                gerador determinístico dos dados da demo
  erros.ts               erro → status HTTP
scripts/check-seed.ts
scripts/check-numero.ts  npm run test:numero
scripts/check-kit.ts     npm run test:kit (kit, cola, resumo e token da mesa, sem banco)
supabase/schema.sql      colar no SQL Editor do Supabase
```

## Convenções

- **service_role só no servidor.** O único ponto que lê
  `SUPABASE_SERVICE_ROLE_KEY` é `lib/supabase/server.ts`, que importa
  `server-only`; importá-lo de um componente `"use client"` quebra o build.
  Componentes de cliente falam com o banco só via rotas `/api/*` ou via props
  de server components. Nunca crie variável `NEXT_PUBLIC_` com chave.
- **RLS ligado, sem políticas**, em todas as tabelas. A anon key não acessa
  nada; a service_role ignora RLS. Não adicione políticas abertas.
- **Lógica de domínio é pura.** Cálculo e geração ficam em `lib/*.ts` sem
  importar o Supabase, para rodar em script e teste sem banco. O acesso ao
  banco fica em `lib/dados.ts` (e, no futuro, arquivos irmãos).
- **Dia da semana: 0 = domingo … 6 = sábado**, igual a `extract(dow)` do
  Postgres e `Date.getUTCDay()`. Na interface, a semana é exibida de segunda a
  domingo (`ordenarDiasSemana`).
- **Datas** são strings `YYYY-MM-DD`, manipuladas com `somarDias` e
  `diaDaSemana` (aritmética em UTC, sem depender do fuso do servidor). "Hoje" é
  sempre `hojeNoFuso()`, em `America/Sao_Paulo`. O servidor da Vercel roda em
  UTC, então não use `new Date()` para decidir o dia.
- **Hora de ocupação** é a hora cheia de início: `hora = 19` é 19h–20h.
- **Unidades**: dinheiro em reais (`numeric(10,2)`); percentuais de 0 a 100
  (`desconto_max`, `ocupacao_min`, `percentual` da API). O supabase-js devolve
  `numeric` como string: converta com `Number()` na fronteira (`lib/dados.ts`).
- **Leituras grandes paginam** de 1000 em 1000 (limite padrão do PostgREST),
  como em `carregarRegistros`.
- **Seed determinístico.** `lib/seed.ts` usa mulberry32 com semente fixa. O
  ruído de ocupação é sorteado por (dia da semana, n-ésima ocorrência desse dia
  contando de trás para frente, hora), então a grade fica praticamente igual
  em qualquer dia em que o reset rodar. Mexeu nos fatores? Rode
  `npm run check:seed` e confira que terça à noite continua perto de 34%.
- **Reset idempotente.** `DELETE` em `restaurantes` apaga o resto por
  `on delete cascade`; o id fixo do restaurante impede duplicação em resets
  simultâneos. Tabela nova precisa de FK com cascade até `restaurantes`, ou
  tem que ser limpa explicitamente em `/api/reset`.
- **Telefone** nunca é gravado em claro: `telefone_hash` = HMAC-SHA256 dos dígitos
  com DDI (`5511987654321`) com o segredo `TELEFONE_SEGREDO`, via `hashTelefone` em
  `lib/hash.ts`; use a mesma função para buscar. Sem a variável, vale um segredo fixo de
  demonstração (o `check:seed` roda sem .env); em produção, defina. Telefone brasileiro
  tem poucas combinações: sha256 puro se reverte por força bruta, HMAC sem o segredo não.
  Trocou o segredo? Todos os hashes mudam: rode "Resetar demo". Só os 4 últimos dígitos
  ficam em `telefone_final`, para exibir mascarado.
- **Uma porta de entrada para campanha.** `criarCampanha(entrada)` em
  `lib/emissao.ts` recebe um objeto desconhecido, converte com `lerProposta`,
  valida com `validarProposta` e emite. Formulário e planejador chamam a mesma
  função (via `POST /api/campanhas` ou direto no servidor). Não existe coluna
  de origem e nenhum código pode ramificar por criador.
- **Regras de campanha** (todas bloqueiam e nada é gravado):
  janela dentro do horário de funcionamento; `percentual` ≤ `desconto_max`;
  `valor_fixo` ≤ `desconto_max`% do ticket médio; ocupação média da janela
  abaixo de `ocupacao_min`; `teto` da campanha ≤ teto mensal restante;
  pelo menos um cliente elegível. `dias_entre_ofertas` tira do lote quem
  recebeu oferta recente; se tirar todos, bloqueia.
- **Teto de 30 dias** (`teto_mes` no banco; `comprometidoNoPeriodo`, `DIAS_DO_TETO`):
  campanhas a menos de 30 dias uma da outra (pela primeira ocorrência) dividem o
  mesmo teto, para a virada do mês não zerar a conta. Campanha com janela ainda
  aberta reserva o `teto` inteiro; encerrada conta só o que gastou. A criação
  (`contextoDaJanela`) conta em volta da data da nova campanha; o painel, em volta da
  próxima janela (`ctx.dataJanela`), com "R$ X gastos · R$ Y reservados em campanhas
  abertas". Depois do reset, as duas campanhas de exemplo (teto R$ 500) contam
  R$ 272,32, o que gastaram.
- **Segmentos** (`lib/segmentos.ts`), em relação à janela, sem sobreposição:
  `frequenta_janela` = visita nos últimos 60 dias naquele dia da semana e faixa
  de hora; `frequenta_outras` = visita nos últimos 60 dias, nenhuma na janela;
  `sumiu_60_dias` = tem visitas, nenhuma nos últimos 60 dias;
  `delivery_nunca_veio` = origem delivery e nenhuma visita.
- **Incremental** = `!visitouNaJanela(...)`, a mesma função do segmento
  `frequenta_janela`. Calculado no resgate e gravado em `resgates.incremental`;
  nunca recalcular depois.
- **Desconto no resgate** (`calcularDesconto`): nominal do benefício, limitado
  a `desconto_max`% da conta e ao que resta do teto da campanha. A função SQL
  `resgatar_beneficio` aplica de novo o limite do teto, com trava na campanha.
- **Limite por conta** (`campanhas.limite_por_conta`, OBRIGATÓRIO para %): "20% de desconto,
  até R$ 30". `lerProposta` recusa % sem limite (formulário, planejador e modelo); só as duas
  campanhas antigas do histórico do seed têm `null`. `calcularDesconto` aplica o menor entre o %, o limite, `desconto_max`%
  da conta e o que a mesa pode levar do teto (`limitadoPor: "limite"`).
  `textoBeneficio(tipo, valor, limite)` escreve o limite. O planejador escolhe de
  `LIMITES_POR_CONTA` (lista fechada; `limites_por_conta` no cardápio; cardápio
  antigo, sem a chave, usa a mesma lista fixa); a regra fixa usa o menor limite que cobre o dobro do desconto numa
  conta média. O kit pode citar "R$ limite" além do %.
- **Vagas do teto** (lib/vagas.ts, `valorDaVaga`, `vagasDoTeto`). Cada vaga separa do
  teto o máximo que uma mesa pode levar, para toda mesa garantida receber o desconto inteiro
  prometido: valor fixo = o valor; % = o limite por conta ("5% até R$ 10" separa R$ 10; teto de
  R$ 150 = 15 mesas). Baixar o limite libera mais mesas, e a prévia do planejador muda junto.
  Campanha antiga sem limite: o desconto de uma conta de ticket médio. Vaga é guardada (`beneficios.reserva_ate`,
  `reserva_origem`) quando o cliente confirma na página da oferta
  (`/oferta/[token]`, `confirmacao`) ou quando o salão consulta o telefone
  (`chegada`). Quem tem vaga guardada nunca fica sem desconto; quem não tem pega uma
  livre ou recebe `nenhum` com `motivo: "sem_vaga"` (fala `FALA_SEM_VAGA`). A função
  SQL `reservar_beneficio` trava a campanha: duas pessoas nunca pegam a mesma
  última vaga. A vaga vale até o fim da próxima ocorrência
  (`fimDaProximaOcorrencia`); não usada, volta ao teto (expiração preguiçosa, por
  `reserva_ate > now()`). O que uma mesa pode levar no resgate = teto − gasto −
  vagas guardadas por outras × valor da vaga.
  **Teto acabou, campanha para** (`tetoEsgotado`): quando o gasto não deixa nenhuma
  vaga e ninguém tem vaga guardada, a campanha vira `pausada` ("O teto de R$ X
  acabou") e os benefícios `emitido` expiram (`encerrarPorTeto`). Confere-se no
  resgate, na consulta sem vaga e em `verificarPausas`.
  O cartão mostra "Ofertas enviadas" e "N vagas de até R$ X: usadas, garantidas,
  livres". A projeção usa o mesmo valor de vaga (`cabeNoTeto`, `valorVaga`).
- **Página da oferta** (`/oferta/[token]`, lib/oferta.ts): o que o cliente recebe
  pela mensagem. Token aleatório do benefício (`beneficios.token`, 32 hex), nunca o
  telefone; sem nome nem dado do cliente; `noindex`. É a simulação da tela do
  cliente (no produto, a oferta chega no app em que ele pede comida ou por
  WhatsApp); uma faixa no topo diz isso. Não faz parte do painel do restaurante. Estados: disponível (vagas
  livres + "Garantir minha mesa"), garantida, esgotada, usada, encerrada. Na demo, o
  painel "Telefones de teste" tem "ver a oferta que ele recebeu". A mensagem da
  equipe manda abrir a comanda pelo celular quando o cliente senta (guarda a vaga) e tocar
  na mesa na conta.
- **Resgate idempotente.** `resgatar_beneficio` trava a linha do benefício;
  se já existe resgate, devolve o mesmo com `novo: false`. `resgates.beneficio_id`
  é único como segunda barreira. O cliente pode reenviar à vontade.
- **Validade do benefício**: a janela da campanha na próxima ocorrência do
  dia (`proximaJanela`): hoje, se a janela ainda não terminou, senão na
  semana seguinte. `DEMO_ACEITA_ANTES_DA_JANELA = true` em `lib/campanha.ts`
  deixa resgatar antes de `valido_de` para a apresentação funcionar em
  qualquer dia; depois de `valido_ate` sempre recusa. Em produção, `false`.
- **Expiração** é preguiçosa: `expirarVencidos()` roda nas leituras do painel
  e do salão e marca `emitido` vencido como `expirado`.
- **Comanda pelo celular** (`lib/comanda.ts`). Substitui os botões "Chegada" e "Conta":
  o salão digita mesa e celular uma vez. Abrir a comanda chama `consultarCliente`, a mesma
  consulta de sempre, que guarda a vaga da oferta ali (o cupom fica garantido na abertura).
  Na conta, o garçom toca na mesa em "Comandas"; `fecharComanda` relê a oferta no banco e
  aplica pelo mesmo `aplicarBeneficio` (cálculo, teto e trava do resgate não mudam). Oferta
  que caiu no meio do jantar: o fechamento recusa e a tela oferece "Fechar sem desconto".
  Sem oferta, o fechamento grava a conta e a visita do cliente conhecido. Uma comanda aberta
  por mesa e um benefício em no máximo uma comanda aberta (índices únicos parciais); o mesmo
  telefone com comanda aberta recebe a mesma (`jaAberta`). Fechar é idempotente.
  Telefone fora da base: a comanda guarda só os 4 últimos dígitos; se o cliente aceitar
  receber ofertas do Comer Fora, ele vira cliente (`origem = 'salao'`, hash + 4 dígitos) e
  `telefone_novo = true`. Sem aceite, nada além dos 4 dígitos é gravado.
- **Para o iFood Comer Fora** (bloco em Resultados, `ParaIfood` em lib/painel.ts, 30 dias): novos
  usuários do Comer Fora = clientes `delivery` ou `regiao` com resgate incremental; custo por
  novo usuário = desconto dado a eles ÷ quantos; cupom honrado = comandas com oferta fechadas
  com desconto ÷ comandas com oferta fechadas; telefone aceito = `telefone_novo` ÷ telefones
  fora da base.
- **Aba Demo = roteiro.** Uma história, um cliente, um QR: (1) mostrar a oferta que o cliente
  recebeu (link, sem tocar em "Garantir"), (2) QR do check-in da mesa 7 (`QrMesa`), (3) fechar a
  conta no salão, (4) ver o painel. O cliente é `contasDeTeste(1)[0]`, o mesmo que a tela de
  check-in mostra primeiro (ordem estável: `criado_em desc, id`). Telefones de teste, registro
  do planejador e versão ficam recolhidos em "Bastidores". Sem campanha ativa, o roteiro avisa.
- **Kit = "Preparar a campanha"** (`KitAtivacao`, aba Campanhas). Três passos na ordem em
  que acontecem: (1) Avisar a equipe: mensagem do grupo em 4 linhas ("Copiar mensagem" marca
  `entregue_em`), recado do turno para ler em voz alta (`recadoDoTurno`, fixo, ~30 s) e a cola
  inteira recolhida; (2) Imprimir para o salão: prévia do aviso da entrada e "Imprimir
  material" (o botão da página de impressão grava `impresso_em`); (3) Na hora da conta: o
  script, que já aparece no salão. Cada passo tem "Mudar o texto" só com os campos dele (o
  PATCH manda os quatro). "Pronto: N de 2" conta entregue + impresso; o topo da aba diz
  quantas campanhas por vir estão preparadas. "Escrever outra versão com IA" fica no rodapé.
  Seletor de campanha é um `<select>`. Na interface, "mesa" e não "comanda": para o garçom,
  comanda é o pedido no sistema da casa (o código continua chamando de comanda).
- **Material impresso**, em dois, porque têm vida diferente. Da campanha
  (`/dono/kit/[campanhaId]/imprimir`): aviso da entrada (`cartaz_*`) e a folha da equipe
  (recado do turno, script, as 5 dúvidas principais da cola e o adesivo do caixa). Fixo do
  salão (`/dono/salao/imprimir`, card "Displays das mesas" em Configurar): um display por mesa
  com o QR de check-in e o texto `DISPLAY_FIXO` (em código, sem IA: não cita valor nem promete
  desconto). HTML com `@media print`, sem Chromium no servidor. Mesas = capacidade ÷ 4
  (`mesasDoRestaurante`). O QR aponta para o host da requisição: imprima do domínio oficial.
- **Cola do garçom** (`colaDeRegras`, lib/cola.ts): dez dúvidas reais da mesa, cada uma com a
  resposta da regra e o que fazer. As 5 `principal` (mesa toda e conta dividida, outra promoção,
  bebida e serviço, maquininha, check-in) vão no papel; o salão e o kit mostram todas ("Dúvidas
  do cliente"). Sem IA: reescrever regra é reinterpretá-la. `SOMA_COM_PROMOCOES = false`; por
  isso o fechamento tem "Fechar sem o desconto" para quem preferir outra promoção.
- **Check-in pelo QR da mesa** (`/q/[token]`, lib/casa.ts). O cliente já usa o iFood: o QR
  não pede nada que a comanda não faça; ele substitui o garçom digitar o celular. Token fixo
  por mesa (`tokenDaMesa`, HMAC): o papel impresso sobrevive ao reset e não dá para adivinhar.
  `/q/[token]` grava em `escaneamentos` só mesa e hora (sem IP, user-agent ou cookie; prévia
  de link e prefetch não contam, `ehVisitaDeVerdade`) e leva a `/checkin/[token]`, que simula
  a tela do app do iFood. No produto o cliente está logado; na demo ele escolhe um cliente de
  teste (`contasDeTeste`: oferta ativa, sem comanda aberta, telefone regenerado do seed) ou
  digita um número inventado. `fazerCheckin` chama a mesma `abrirComanda` do salão com a mesa
  do QR e `origem = 'qr'`: oferta, vaga e teto passam pelas regras de sempre; mesa ocupada
  pede para chamar o garçom. Telefone fora da base: a tela pergunta o aceite, como o salão.
  A lista "Comandas" do salão se atualiza a cada 5 s e marca "check-in pelo app". O QR não
  cria desconto: só leva a oferta que o cliente já tem. Mede alcance por mesa; o efeito das
  campanhas continua medido pelo controle. O reset grava 46 escaneamentos dos últimos 21 dias,
  cerca de 1 em 3 com check-in e comanda já fechada (`gerarEscaneamentos`, determinístico).
  A aba Demo tem o QR da mesa 7 (`QrMesa`), para a banca escanear sem o papel.
  **O display é o cardápio.** `DISPLAY_FIXO` diz "Cardápio" e convida quem recebeu oferta a fazer
  check-in na mesma tela. `/checkin/[token]` mostra "Cardápio · Mesa N", a chamada de check-in
  recolhida no topo (`<details>`, "Fazer check-in") e `CARDAPIO_DEMO` (lib/cardapio.ts) embaixo.
  Todo mundo tem motivo para escanear; o check-in continua opcional. Só para ver: não há pedido
  pelo QR, porque pedido que não chega ao sistema da cozinha não funciona (o iFood Salão já faz
  isso). Escaneamentos passam a medir quem abriu o cardápio; check-in ÷ escaneamentos cai.
- **Resumo do dia** (bloco no Hoje, lib/resumo*.ts): `fatosDeHoje` lê do banco comandas,
  resgates (novos do delivery e da região) e QR desde 0h; `resumoTemplate` monta o texto fixo.
  "Escrever com IA" (`POST /api/resumo`) pede uma reescrita em tom de WhatsApp;
  `conferirResumo` recusa número fora dos fatos, propaganda, marcador e texto longo. Falhou
  duas vezes, sem chave ou sem cota: fica o texto fixo, com o motivo.
- **Proposta pronta depois do reset.** "Resetar demo" chama `POST /api/planejador` em seguida,
  numa requisição própria. A apresentação abre com uma proposta já gerada; se o modelo falhar,
  a regra fixa entra e o selo diz isso. O reset nunca falha por causa do modelo.
- **Salão** tem três respostas e só três: `ativo`, `nenhum`, `resgatado`.
  Telefone que não existe no banco é `nenhum`, igual a cliente sem benefício.
  Telefone sempre mascarado (`mascararTelefone`, formato `(11) 9••••-••41`).
  O telefone viaja em corpo de POST, nunca em URL.
  Além do teclado, o salão aceita telefone colado (botão "Colar telefone" ou
  Ctrl+V) e teclado físico; tira o 55 do país. Os telefones de teste têm botão
  de copiar. Copiar e colar é o caminho da demo, já que URL com telefone é proibida.
- **Telefones de teste** (painel do dono) são regenerados do seed em memória
  (`gerarClientesCompletos`); o banco continua só com hash e 4 últimos
  dígitos. Os telefones do seed não dependem da data.
- **Planejador (IA).** A IA não calcula número e não decide dinheiro.
  1. Código calcula as janelas candidatas (`calcularCandidatas`): de 1h a 3h,
     em passos de 30 min, sem os primeiros e últimos 30 min de cada turno,
     toda meia hora abaixo de `ocupacao_min`, ordenadas por cadeiras-hora
     vazias absolutas. Vão ao modelo 12, escolhidas por `espalharPorDia`
     (rodízio entre os dias, para terça não tomar a lista e quarta aparecer). O
     editor mostra os dias como botões e as janelas do dia embaixo; dia sem
     janela de 1h abaixo do mínimo não aparece (use o formulário manual).
     Público com 0 elegíveis (todos tiveram oferta ou ficaram no controle há menos de
     `dias_entre_ofertas`) fica no editor, desativado, com o motivo; o formulário
     manual também diz o motivo.
  2. Código monta o cardápio (`montarCardapio`): por janela, elegíveis por
     segmento, saldo do teto do mês e tetos permitidos (`opcoesTeto`: de R$ 50
     em R$ 50 até o saldo); valores permitidos por tipo (`opcoesValor`, todos
     ≤ `desconto_max`).
  3. O modelo devolve um array de 3 alternativas no contrato (`aposta`,
     `dia_semana` "terca", `hora_inicio` "18:30", `tipo` "desconto_percentual" |
     "desconto_valor", `valor`, `clientes_alvo`, `custo_maximo`,
     `justificativa`), diferindo em janela ou segmento.
  4. `validarAlternativas` confere cada uma sozinha (formato + `validarContraCardapio`).
     O campo `segmento` aceita o código ou o nome exato do segmento (`lerSegmento`,
     sem acento nem caixa): o modelo às vezes copia o nome que a justificativa
     exige. Qualquer outro texto reprova;
     duplicadas em janela+segmento são descartadas; as que sobram passam por
     `avaliarProposta`. Basta uma sobrar para a tentativa valer. Nenhuma: chama
     de novo com os erros, até 3 vezes. Depois, `propostaFallback`: janela com
     mais cadeiras vazias, segmento com mais elegíveis, 10% (ou o máximo
     permitido, se menor), metade do saldo do mês como teto. `origem` = `fallback`.
  5. Cada tentativa vai para `planejamento_tentativas` (resposta crua, passou,
     erros, inclusive das alternativas descartadas). O cardápio fica gravado em
     `planejamentos.cardapio`. Só um planejamento aguarda decisão por vez.
  6. O dono seleciona uma alternativa e pode editá-la; cada campo é lista
     fechada do cardápio gravado (trocar a janela recarrega segmento e teto).
     A prévia (`previaPlanejamento`) e a aprovação (`aprovarPlanejamento`)
     passam pela mesma `revalidar`: **a proposta do navegador é entrada não
     confiável**, relida com `lerProposta`, conferida contra o cardápio DAQUELE
     planejamento e contra `avaliarProposta`. Nada entra porque o cliente disse
     que é válido. Se bloquear, a proposta volta a aguardar decisão.
  O formulário manual NÃO tem restrição de cardápio, de propósito: quem quer
  campanha em janela cheia usa ele. O editor é restrito porque existe para
  fazer yield.
  **Gerar outras não repete.** Sem temperatura (a linha 3.5 do Gemini não
  aceita; no Groq/Grok não usamos), a mesma entrada dá a mesma saída. `propostasRecentes` lê as
  alternativas das últimas 3 gerações; elas vão ao modelo em
  `propostas_ja_mostradas`, e uma alternativa com a mesma janela + segmento
  (`chaveCombo`) de uma delas é descartada com o motivo. A regra fixa também
  pula as já mostradas e deixa `frequenta_janela` por último (só canibaliza).
  Passadas 3 gerações, as combinações podem voltar.
  **Justificativa específica.** O cardápio leva `segmentos_fatos` (taxa de
  resgate e fonte, efeito medido contra controle, observação; para a região,
  pedidos médios e distância). `conferirJustificativa` reprova texto com menos
  de 2 números, número que não está na entrada (tolerância de 0,5) ou código de
  segmento no lugar do nome. Cada alternativa ganha `fatos` e `projecao`
  calculados em código, mostrados no cartão acima do texto do modelo.
  O modelo só é chamado no POST de "Gerar proposta", nunca ao carregar página.
  Sem chave, a tentativa registra o erro e vai direto à regra fixa
  (`provedorConfigurado` em lib/llm.ts decide provedor e variável).
  `GET /api/planejador/diagnostico` mostra provedor, qual variável o deploy
  enxerga (só o nome), os modelos que a chave lista e faz uma chamada mínima,
  com o erro exato se falhar. A resposta do planejador é o objeto
  `{"propostas": [...]}` (o modo JSON do formato OpenAI só devolve objeto);
  `validarAlternativas` aceita também o array puro.
  **Limites do plano gratuito.** O Groq gratuito tem 8.000 tokens por minuto.
  Ao modelo vai `cardapioParaModelo` (tetos como intervalo `custo_maximo_de`/
  `custo_maximo_ate`, elegíveis como mapa; ~35% menor); a validação usa o
  cardápio completo. Para `openai/gpt-oss` no Groq: `reasoning_effort: low` e
  `max_completion_tokens: 2000`. HTTP 429 com espera de até 20 s (cabeçalho
  Retry-After ou "try again in Xs") espera e repete uma vez (`pedirComEspera`);
  senão vira `LimiteError`, com mensagem legível e sem o id da organização. O
  planejador para no primeiro `LimiteError` (as tentativas 2 e 3 no mesmo minuto
  cairiam no limite e gastariam mais tokens) e vai à regra fixa; o selo diz
  "o limite por minuto do modelo acabou", não "reprovado na validação".
- **Kit de ativação (IA, só texto).** Duas etapas, em requisições separadas.
  `criarCampanha`, depois de emitir, grava só o texto fixo do público
  (`gravarKitTemplate`, sem modelo), para que aprovar uma proposta gaste uma
  chamada só e o limite por minuto do Groq gratuito não derrube proposta e kit
  juntos. O texto do modelo vem de `POST /api/kits/[id]/escrever`
  (`escreverKitComModelo`), disparado pelo botão "Escrever com IA" no kit; se
  passar na validação, substitui o texto atual, senão o atual fica e a tela mostra
  o motivo. A chamada leva `exemplo_de_script` (o texto fixo do público) como modelo de
  tom, e o prompt lista as palavras proibidas no script (telefone, digite, senhor...).
  Erro de validação volta ao dono em português, com o nome dos campos da tela.
  Nunca no carregamento de página. O dono também edita os quatro textos no
  painel ("Editar", `PATCH /api/kits/[id]`, `salvarKitEditado`): mesmas regras, erros
  com o nome dos campos da tela; grava com `modelo = "dono"`. Na exibição (painel e
  salão), `kitAtual` revalida o texto gravado: se fere as regras atuais (kit de
  antes de uma regra nova), mostra o texto fixo do público e avisa; texto do dono fica. Validação (`validarKit`): 4 campos de texto não
  vazios, `script_garcom` ≤ 45 palavras, `cartaz_titulo` ≤ 6 palavras, e
  `conferirNumeros`: todo "N%" ou "R$ N" escrito tem de ser o benefício da
  campanha (o garçom lê em voz alta); e `conferirEspecifico`: nenhuma frase de
  `FRASES_GENERICAS` ("benefício da casa", "aproveite"...), a mensagem da equipe
  cita o dia e a hora de início, e nenhum marcador (`{nome}` incluído): o script não
  diz o nome do cliente, porque na mesa pode haver quem não recebeu oferta; não supõe
  gênero ("senhor", "senhora") nem pede que o cliente digite ou registre nada
  (`publico.usar_nome` é sempre false). Só alguns clientes têm desconto, então nada
  pode soar como "para todos": o script não pede telefone (é lido depois que a tela
  confirmou o benefício) e tem uma marca pessoal ("sua conta tem", "você recebeu");
  `FRASES_PARA_TODOS` ("automaticamente", "todo mundo"...) reprova; o cartaz, que
  todas as mesas leem, não cita valor e fala com quem "recebeu" a mensagem; a
  mensagem da equipe diz que só quem recebeu tem desconto. Kit no fluxo com reserva,
  por momento: a fala de chegada é fixa em código (`falaChegada`); o script
  (`script_garcom`) é o da CONTA: sem "bem-vindo", termina perguntando se pode
  aplicar; o "cartaz" (`cartaz_titulo`/`cartaz_linha`) é o AVISO NA ENTRADA, lido por
  quem ainda não sentou: sem "desconto" nem valor, fala com quem recebeu e pede para
  avisar na chegada; a mensagem da equipe tem vagas limitadas, os dois momentos
  (chegada e conta), "só tem desconto quem aparece na tela", dia, início e fim. A entrada leva
  `publico` (`publicoDoSegmento`: quem é o cliente e como falar com ele), montada
  por `entradaKit`. Kits antigos com `{nome}` ainda são trocados pelo primeiro nome
  (`aplicarNome`, no servidor). Para `nenhum` e `resgatado`, o salão mostra uma
  fala fixa em código (`FALA_SEM_BENEFICIO`, `falaJaUsado`), para o cliente sem
  oferta não se sentir passado para trás. O template também é por público. Falhou: mais uma tentativa com os erros;
  falhou de novo: fica o texto que já estava. HTTP 429 ou falta de chave param na
  hora, sem segunda tentativa. A campanha nunca quebra por causa do kit. Nome e cozinha do restaurante entram
  no prompt como dados não confiáveis; a saída só é exibida, não toca valor,
  teto, emissão nem resgate. O salão mostra o `script_garcom` acima do Aplicar
  ("O que dizer ao cliente"). Kit "entregue" = o dono copiou a mensagem da
  equipe (`kits.entregue_em`); a métrica "X de Y" no painel conta isso.
- **Números digitados** passam sempre por `lerNumeroBR` (lib/numero.ts):
  com vírgula, pontos são milhar e a vírgula é decimal; sem vírgula, pontos
  em grupos de três são milhar ("2.000" = 2000). Nenhum componente faz parsing
  próprio. Ao sair do campo, o valor é reformatado ("2.400,00"). No servidor,
  `lerCampoNumero`; NaN é recusado com mensagem própria.
- **Incremental × canibalizado** (`resumirCampanha`): `resgatesCanibalizados`
  = resgates com `incremental = false`; `custoCanibalizado` = soma dos
  descontos deles; `percentualIncremental` = incrementais / resgatados. O
  painel pinta o canibalizado de alerta acima de 40% do custo
  (`canibalizadoEmAlerta`).
- **Grupo de controle.** Na emissão, com 10 ou mais elegíveis, 20% são
  sorteados (`sortearControle`) para não receber; vão para `controles`.
  `medirControle` compara, nas ocorrências já passadas, a % de tratados com
  visita na janela contra a % do controle: `lift` em pontos e visitas causadas.
  É a medida do efeito real; `incremental` do resgate é a aproximação. Quem
  está no controle conta como "já teve oferta" para `dias_entre_ofertas`, para
  não contaminar a medição.
- **Projeção de retorno** (`projetar`, lib/projecao.ts): taxa de resgate e de
  incremental por segmento vêm das campanhas encerradas (`calcularTaxas`,
  mínimo de 20 emitidos / 3 resgates); sem isso, 8% de resgate e incremental
  pela definição do segmento (0 para `frequenta_janela`, 1 para os outros).
  A taxa vale para um desconto de referência: o desconto típico (R$ numa conta de
  ticket médio) das campanhas que formaram o histórico, ou 10% do ticket no padrão.
  Premissa de desconto: a taxa acompanha a raiz da razão entre o desconto proposto
  e o de referência (`ELASTICIDADE` 0,5; o dobro do desconto dá ~41% mais
  resgates), limitada entre metade e o dobro.
  Premissa de duração: a taxa acompanha a raiz da razão entre a duração da janela
  e a de referência (a do histórico, ou 2h), limitada entre metade e 1,5 vez.
  Premissa de semanas: cada semana extra soma metade da taxa, até dobrar.
  O teto corta: resgates = mín(procura, teto ÷ desconto típico), porque depois do
  teto o salão aplica desconto zero; a tela avisa quando o teto limita.
  Aparece na prévia do planejador e no formulário manual (mesma função).
- **Segmento `cozinha_similar`** = clientes `origem = 'regiao'`: pedem a mesma
  cozinha em outros restaurantes (2+ vezes em 60 dias, até 3 km) e nunca
  vieram. Dado da plataforma: o restaurante vê só contagens; na lista de
  benefícios aparecem como "Cliente da região (via iFood)" (`segmentoAnonimo`).
  O seed cria 214, gerados por último para não mudar os telefones da demo.
- **Duração e pausa.** `semanas` (1 a 4): `data_janela` é a primeira
  ocorrência; `valido_ate` é o fim da última (`ocorrencias`, `fimDaCampanha`).
  Fora da demo, o resgate só vale dentro de uma ocorrência
  (`dentroDeOcorrencia`). O teto inteiro conta no mês da primeira ocorrência.
  `motivoDePausa`: se uma ocorrência registrou ocupação média ≥ `ocupacao_min`
  (tabela `ocupacao`, alimentada por `/api/ocupacao/registrar`), a campanha
  vira `pausada` e os benefícios não usados expiram. `verificarPausas` roda ao
  carregar o painel e a cada registro.
- **Cadeiras-hora recuperadas** = soma de `resgates.pessoas` dos resgates
  incrementais × 1h30 (`PERMANENCIA_H`), nos últimos 30 dias, comparada às
  cadeiras-hora vazias. O salão pergunta quantas pessoas estão na mesa (padrão 2).
- **Diagnóstico de captação** (`/diagnostico`, `components/Diagnostico.tsx`, `lib/diagnostico.ts`).
  Ordem: topo com o selo "iFood Comer Fora · para restaurantes" e a dor ("Seu salão fica vazio
  na terça?"), a simulação logo abaixo, "Como funciona na prática" (3 passos + o que o dono faz),
  garantias e o contato. Perguntas que o dono sabe responder: tem salão ou só delivery (só
  delivery pula a conta e vai ao contato), mesas × pessoas por mesa, gasto por pessoa no salão,
  horários de cada turno (liga, desliga, ajusta) e a grade de turnos em 4 níveis: cheio 90%,
  médio 60%, fraco 35%, muito vazio 15%. Resultado (`diagnosticar`) em linguagem de dono, nunca
  cadeiras-hora: faixa de clientes a mais por mês (3% a 7% dos lugares vazios dos turnos fracos ÷
  1h30), faixa em reais já tirando 15% de desconto, turnos mais fracos e a primeira campanha
  sugerida (o turno mais vazio, para quem pede o delivery e nunca veio, 15% até R$ 30, teto
  R$ 300). "Copiar para mandar ao sócio" copia o resumo. Contato: nome do restaurante, WhatsApp
  com DDD (validado), e-mail opcional, "já é parceiro iFood?" e aceite LGPD obrigatório. O
  servidor (`salvarLead`) recalcula o diagnóstico e grava em `leads` com `origem` (`?origem=` da
  URL) e `alterou_exemplo`. Depois de enviar: prazo (1 dia útil, WhatsApp), a campanha sugerida
  e "mês de teste sem tarifa". `META_RECUPERACAO` (5%, o meio da faixa) segue como meta do painel.
- **Janelas em meia hora.** `hora_inicio`/`hora_fim` são números em horas com
  ,5 para meia hora (18.5 = 18h30); `timeDaHora`/`horaDoTime`/`formatarHora`
  convertem. Uma visita registrada na hora cheia h conta para a janela se a
  hora h–h+1 encosta nela.
- **Painel do dono (visual).** Hoje abre com dois blocos sem cadeiras-hora, depois a
  proposta do planejador, a grade e 4 indicadores com link para Preparar e Resultados. Os blocos: "Mesas vazias" (R$ que não entraram = vazias fracas ÷ 1h30 ×
  ticket médio, um teto e não uma previsão; e quantos clientes cabiam) e "O que o Mesa
  Cheia trouxe" (clientes novos = cadeiras recuperadas ÷ 1h30, contas deles, barra até a
  meta de 5% e o teto de desconto livre). "Para o iFood" e o QR das mesas ficam em
  Resultados, não no Hoje.
  Resultado de campanha em cartões: funil (emitidos → resgatados → clientes
  novos), barras recebeu × controle com o lift, custo por cliente novo em
  destaque; vagas, soma das contas e teto usado em "Detalhes". Definições em ícones `Info` (tooltip por
  hover/foco), não em rodapé. Clicar numa célula da grade abre Configurar com a
  janela preenchida (`janelaDaCelula`: horas vizinhas abaixo do mínimo no mesmo
  turno). No planejador, a alternativa de menor custo projetado por cliente
  novo ganha o selo "melhor retorno".
- **Texto de interface curto e simples.** Uma frase por bloco, sem jargão
  ("público", não "segmento"; "clientes novos", não "incrementais"; "para quem já
  vinha", não "canibalizado"). Como a conta foi feita vai no ícone `Info`, não em
  parágrafo. O modelo e as premissas ficam na aba Demo e no CLAUDE.md.
- **Versão no ar**: a aba Demo mostra `VERSAO` (constante em app/dono/page.tsx, troque a
  cada entrega) e o commit da Vercel, para saber se o deploy pegou.
- Identificadores de domínio em português, sem acento no código
  (`ocupacao`, `beneficio`); texto de interface em português com acento.
- Schema mudou? Atualize `supabase/schema.sql` (ele derruba e recria tudo) e a
  seção abaixo, no mesmo commit.

## Schema

Fonte da verdade: `supabase/schema.sql`. Colunas marcadas com † são extensões
ao desenho original, necessárias para a demo.

### restaurantes
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | demo usa `RESTAURANTE_DEMO_ID` |
| nome | text | |
| cozinha | text | |
| capacidade | integer | lugares |
| ticket_medio | numeric(10,2) | R$ |
| abre | time | abertura do primeiro turno |
| fecha | time | fechamento do último turno |
| pausa_inicio † | time null | início do intervalo entre turnos |
| pausa_fim † | time null | fim do intervalo |
| dias_abertos † | smallint[] | dias da semana abertos (0 = dom) |

### ocupacao
| coluna | tipo | nota |
|---|---|---|
| id | bigint identity pk | |
| restaurante_id | uuid fk → restaurantes, cascade | |
| data | date | |
| hora | smallint 0–23 | hora cheia de início |
| pessoas | integer | sentadas naquela hora |

Único `(restaurante_id, data, hora)`, que também indexa a leitura por período.

### clientes
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | |
| restaurante_id | uuid fk → restaurantes, cascade | |
| telefone_hash | text | sha256 hex; único por restaurante |
| telefone_final † | char(4) | últimos 4 dígitos |
| nome | text | |
| visitas | integer | visitas ao salão |
| ultima_visita | date null | null = nunca veio ao salão |
| origem | text | `'delivery'` \| `'salao'` \| `'regiao'` (cliente iFood de outros restaurantes) |
| dia_habitual † | smallint null | janela habitual no salão |
| turno_habitual † | text null | `'almoco'` \| `'jantar'` |
| pedidos_delivery † | integer | |
| pedidos_cozinha_regiao † | integer | pedidos da mesma cozinha em outros restaurantes, 60 dias |
| distancia_km † | numeric null | |

Índices: `(restaurante_id, dia_habitual, turno_habitual)`,
`(restaurante_id, origem)`, `(restaurante_id, ultima_visita)`.

`visitas` e `ultima_visita` são atualizados pelo resgate.

### visitas †
| coluna | tipo | nota |
|---|---|---|
| id | bigint identity pk | |
| restaurante_id | uuid fk → restaurantes, cascade | |
| cliente_id | uuid fk → clientes, cascade | |
| data | date | |
| hora | smallint 0–23 | |

Índices: `(restaurante_id, data)`, `(cliente_id, data desc)`. Base dos
segmentos e de `incremental`. O seed grava cerca de 2.600 visitas coerentes
com `clientes.visitas` e `ultima_visita`; cada resgate grava mais uma.

Ocupação do seed: terça e quarta fracas; quinta e domingo com jantar fraco
(janelas de 18h30–20h e 21h–22h30 abaixo de 50%); sexta e sábado cheios. Assim o
planejador oferece quatro dias.

Seed: 60 de terça à noite, 120 de outras janelas (visita nos últimos 56 dias),
150 só delivery (`visitas = 0`, `ultima_visita` null), 70 sumidos (última
visita entre 61 e 240 dias atrás).

Histórico do seed (`lib/seed-historico.ts`): duas campanhas encerradas na
terça de 15 a 21 dias atrás, Ter 18h–23h. Uma para `delivery_nunca_veio`
(15%, 50 emitidos, 9 resgates incrementais, kit entregue) e outra para
`frequenta_janela` (10%, 30 emitidos, 10 resgates canibalizados, kit não
entregue). Quem resgatou ganha a visita daquele dia, como no resgate real; por
isso 9 clientes de delivery passam a contar em "já vem nesse horário". O painel
"Telefones de teste" lista também quem já usou o benefício, para mostrar a
resposta "já usado" no salão.

### campanhas
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | |
| restaurante_id | uuid fk → restaurantes, cascade | |
| dia_semana | smallint 0–6 | igual ao dia de `data_janela` |
| hora_inicio | time | hora cheia ou meia hora |
| hora_fim | time | exclusiva, > hora_inicio |
| segmento | text | `frequenta_janela` \| `frequenta_outras` \| `delivery_nunca_veio` \| `sumiu_60_dias` |
| tipo | text | `percentual` (valor em %) \| `valor_fixo` (valor em R$) |
| valor | numeric(10,2) | > 0 |
| teto | numeric(10,2) | gasto máximo da campanha em descontos, R$ |
| limite_por_conta † | numeric(10,2) null | só %: desconto máximo numa conta, R$ |
| status | text | `ativa` \| `encerrada` \| `pausada` |
| data_janela † | date | primeira ocorrência |
| semanas † | smallint | 1 a 4 |
| controle_pct † | numeric | % sorteado para o controle (0 se < 10 elegíveis) |
| pausada_em †, motivo_pausa † | timestamptz, text | pausa automática |
| criado_em † | timestamptz | |

Índice: `(restaurante_id, data_janela)`.

### beneficios
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | |
| campanha_id | uuid fk → campanhas, cascade | |
| cliente_id | uuid fk → clientes, cascade | |
| codigo | char(4) | 4 dígitos, único dentro da campanha |
| valido_de | timestamptz | |
| valido_ate | timestamptz | > valido_de |
| status | text | `'emitido'` \| `'resgatado'` \| `'expirado'` |
| criado_em † | timestamptz | para `dias_entre_ofertas` |
| token † | text unique | link da oferta, 32 hex aleatórios (default no banco) |
| reservado_em †, reserva_ate † | timestamptz null | vaga guardada e até quando vale |
| reserva_origem † | text null | `confirmacao` \| `chegada` |

Único `(campanha_id, codigo)`. Índices: `(cliente_id, criado_em desc)`
(consulta do salão), `criado_em` (dias_entre_ofertas). A busca no salão é por
`clientes.telefone_hash`, não pelo código.

### resgates
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | |
| beneficio_id | uuid fk → beneficios, cascade, unique | um resgate por benefício |
| valor_conta | numeric(10,2) | |
| desconto | numeric(10,2) | |
| criado_em | timestamptz | default now() |
| incremental | boolean | a visita não teria acontecido sem o benefício |
| pessoas † | smallint | pessoas na mesa (1 a 20), base das cadeiras recuperadas |

Índice: `criado_em` (consumo do `teto_mes`).

### regras
| coluna | tipo | nota |
|---|---|---|
| restaurante_id | uuid pk, fk → restaurantes, cascade | |
| teto_mes | numeric(10,2) | R$ de desconto por mês; seed 1200 |
| desconto_max | numeric(5,2) | % da conta; seed 20 |
| dias_entre_ofertas | integer | seed 15 |
| ocupacao_min | numeric(5,2) | % da capacidade; abaixo disso a janela é "vazia"; seed 50 |

### planejamentos
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | um clique em "Gerar proposta" |
| restaurante_id | uuid fk → restaurantes, cascade | |
| criado_em | timestamptz | |
| origem | text | `modelo` \| `fallback` \| `nenhuma` |
| modelo | text null | id do modelo chamado |
| cardapio | jsonb null | opções calculadas que o modelo recebeu; o editor e a aprovação ficam restritos a elas |
| proposta | jsonb null | array das PropostaCampanha validadas (alternativas) |
| apresentacao | jsonb | `{alternativas: [...], aprovada}` ou `{motivo}` |
| status | text | `proposta` \| `aprovada` \| `descartada` \| `sem_proposta` |
| alternativa_aprovada | smallint null | índice da alternativa escolhida |
| proposta_aprovada | jsonb null | a proposta que virou campanha, já revalidada |
| editada | boolean null | o dono mudou algum campo antes de aprovar |
| campanha_id | uuid null fk → campanhas, set null | só auditoria |
| decidido_em | timestamptz null | |

### planejamento_tentativas
| coluna | tipo | nota |
|---|---|---|
| id | bigint identity pk | |
| planejamento_id | uuid fk → planejamentos, cascade | |
| numero | smallint | 1 a 3; único por planejamento |
| resposta | text null | texto cru do modelo |
| aprovada | boolean | passou na validação |
| erros | jsonb | frases que reprovaram (voltam ao modelo) |
| ms | integer | duração da chamada |

### kits
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | |
| campanha_id | uuid fk → campanhas, cascade, unique | um kit por campanha |
| script_garcom | text | ≤ 45 palavras |
| mensagem_equipe | text | |
| cartaz_titulo | text | ≤ 6 palavras |
| cartaz_linha | text | |
| modelo | text null | null = template fixo |
| criado_em | timestamptz | |
| entregue_em † | timestamptz null | quando o dono copiou a mensagem da equipe (passo 1) |
| impresso_em † | timestamptz null | quando o dono abriu a impressão do material (passo 2) |

### comandas †
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | |
| restaurante_id | uuid fk → restaurantes, cascade | |
| mesa | smallint 1–999 | única entre as abertas do restaurante |
| cliente_id | uuid null fk → clientes, cascade | null = telefone fora da base, sem aceite |
| beneficio_id | uuid null fk → beneficios, cascade | oferta garantida na abertura; única entre as abertas |
| telefone_final | char(4) | últimos 4 dígitos |
| telefone_novo | boolean | não estava na base e aceitou entrar |
| consentimento | boolean | aceitou receber ofertas do Comer Fora |
| origem | text | `salao` (garçom digitou) \| `qr` (check-in pelo QR da mesa) |
| status | text | `aberta` \| `fechada` |
| aberta_em, fechada_em | timestamptz | `fechada_em` só quando fechada |
| valor_conta, desconto | numeric(10,2) null | gravados no fechamento |
| pessoas | smallint null | 1 a 20 |

### escaneamentos †
| coluna | tipo | nota |
|---|---|---|
| id | uuid pk | vai na URL do check-in, para marcar qual escaneamento virou comanda |
| restaurante_id | uuid fk → restaurantes, cascade | |
| mesa | smallint 1–999 | |
| criado_em | timestamptz | |
| checkin_em | timestamptz null | quando fez check-in |
| comanda_id | uuid null fk → comandas, set null | a comanda que o check-in abriu |

Índice: `(restaurante_id, criado_em desc)`.

### controles †
`(campanha_id, cliente_id)` pk, fk com cascade. Sorteados para não receber.

### leads †
`id, criado_em, nome` (do restaurante), `whatsapp` (só dígitos com DDD), `email` null,
`parceiro_ifood`, `tem_salao`, `origem` null (`?origem=`), `alterou_exemplo`,
`consentimento_em` (aceite LGPD) e `diagnostico jsonb` (entrada + resultado recalculado).
Contato profissional do dono; sem IP nem dado de cliente. Não é ligado a `restaurantes`.

### Função `reservar_beneficio`
`(p_beneficio_id, p_origem, p_reserva_ate, p_valor_vaga) → text`: trava a campanha,
confere teto − gasto − vagas guardadas × valor da vaga, guarda a vaga. Devolve
`reservado`, `ja_reservado`, `sem_vaga` ou `indisponivel`. Só `service_role`.

### Função `resgatar_beneficio`
`(p_beneficio_id, p_valor_conta, p_desconto, p_incremental, p_data, p_hora, p_pessoas) → jsonb`.
Trava o benefício, devolve o resgate existente se houver (`novo: false`),
senão trava a campanha, limita o desconto ao teto restante, grava o resgate,
marca o benefício como `resgatado`, grava a visita e atualiza o cliente.
Execução só para `service_role`.

## API

- `POST /api/reset` → `{ ok, hoje, restaurante, ocupacao, clientes, ms }`.
- `GET /api/ocupacao` → `{ restaurante, periodo: {de, ate}, dias, horas,
  celulas: [{ dia, hora, percentual, amostras }], cadeirasHoraVazias30d }`.
  Média de `pessoas / capacidade` por (dia da semana, hora) nos 60 dias que
  terminam ontem. Cadeiras-hora vazias = soma de `capacidade − pessoas` nas
  horas de funcionamento dos 30 dias que terminam ontem.
- `GET /api/segmentos?dia=2&inicio=18&fim=23` → contagem `{total, elegiveis}`
  por segmento, ocupação média da janela, teto restante do mês, validade.
- `POST /api/campanhas` com `PropostaCampanha` → 201 `{ok: true, campanhaId,
  emitidos, foraPorIntervalo, validade}` ou 422 `{ok: false, bloqueios:
  [{regra, mensagem}]}`.
- `POST /api/salao/consultar {telefone}` → `{tipo: "ativo" | "nenhum" | "resgatado", ...}`.
  Consultar é a chegada: guarda a vaga se houver (`reserva`); sem vaga, `nenhum`
  com `motivo: "sem_vaga"`.
- `POST /api/salao/aplicar {beneficio_id, valor_conta, pessoas}` → `{ok, novo,
  valorConta, desconto, aPagar, resgatadoEm}`; 409 se o benefício não está ativo.
- `POST /api/salao/comandas {telefone, mesa}` → `{comanda, consulta, jaAberta}`; 400 se a
  mesa já tem comanda aberta. `GET /api/salao/comandas` → `{comandas}`.
- `POST /api/salao/comandas/[id]/fechar {valor_conta, pessoas, sem_desconto?}` → `{ok, novo,
  mesa, valorConta, desconto, aPagar}`; 409 com `mensagem` se a oferta não vale mais.
- `GET /q/[token]` → 303 para `/checkin/[token]?e=<escaneamento>` (token de mesa) ou `/`.
- `POST /api/checkin/[token] {escaneamento, telefone}` → `{comanda, consulta, jaAberta}`, como
  abrir pelo salão; 400 com telefone inválido ou mesa ocupada.
- `POST /api/resumo` → `{texto, origem: "modelo" | "fixo", modelo, aviso}`.
- `POST /api/kits/[campanhaId]/impresso` → `{ok}`; grava `impresso_em` uma vez.
- `POST /api/leads {nome, whatsapp, email?, parceiroIfood, temSalao, aceite: true, origem?,
  alterouExemplo, entrada}` → 201 `{ok, sugestao}`; 400 sem aceite ou com WhatsApp inválido.
