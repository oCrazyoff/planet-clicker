# Planet Clicker: documento de design (refactor)

> Objetivo: refazer o Planet Clicker do zero, sem reaproveitar o código antigo, como um idle/incremental web
> completo: 10 planetas, 10 itens, mais de 60 upgrades, prestígio com árvore permanente e muito "juice" visual.
>
> Stack: **Vite + TypeScript + Svelte 5** (interface) **+ PixiJS 8** (planeta, partículas e efeitos em WebGL).

---

## 1. Loop principal

```
Clicar no planeta ──┐
                    ├──► Energia ──► comprar Itens ──► mais Energia (clique e passivo)
Ganho passivo ──────┘         │
                              └──► comprar Upgrades ──► multiplicadores
Energia total da run ──► avança de Planeta (1 → 10) ──► bônus e visual novo
Planeta 5+ ──► Colapso no buraco negro (prestígio) ──► Matéria Escura ──► upgrades permanentes
```

**Moedas**
| Moeda | Como ganha | Some no prestígio? |
|---|---|---|
| **Energia** ⚡ | clique + passivo | Sim |
| **Matéria Escura** 🌑 | prestígio (Colapso) | Não |

**Fórmulas base**
- Custo do item: `custo = base × taxa^quantidade` (taxa 1.15 nos passivos, 1.18 nos de clique)
- Energia por segundo (EPS): `Σ (item.base × qtd × mult_item) × mult_global × mult_planeta × mult_prestígio`
- Energia por clique: `(1 + Σ itens_de_clique) × mult_clique + EPS × %EPS_no_clique`
- Planeta: `mult_planeta = 1.25^(planeta − 1)`
- Prestígio: `Matéria Escura ganha = floor(10 × ∛(energia_total_da_run / 1e9))`
- Matéria Escura **não gasta** multiplica a produção por `1 + 0.1 × √ME` (com Poder Residual, `0.2`): 100 guardadas dão ×2 (escolha: guardar ou gastar na árvore)

O `number` do JavaScript vai até ~1e308, o que basta para este jogo. Se um dia o jogo passar disso
(modo infinito), troque por `break_infinity.js`.

---

## 2. Planetas (10)

Planetas são **descobertos** pela energia total gerada na run atual e depois **comprados**:
quando a energia da run passa do limite, o próximo planeta aparece no mapa e a viagem custa
**60% desse limite** em energia (`PRECO_PLANETA` em `economia.ts`). Comprar a viagem é uma decisão:
gastar agora para chegar antes ou segurar a energia para itens.

Cada planeta muda o visual (textura, cores da interface, fundo, música), dá +25% de produção
acumulativo e tem um **bônus próprio**, que continua valendo enquanto você está nele ou além dele.

| # | Planeta | Tema visual | Descoberto com | Viagem custa | Bônus | Novidade |
|---|---|---|---|---|---|---|
| 1 | **Terra Nova** | verde/azul, oceanos | 0 | 0 | Luvas ×2 | tutorial |
| 2 | **Rubra** | deserto vermelho, tempestades de poeira | 10 K | 6 K | Drones ×2 | libera upgrades de sinergia |
| 3 | **Glacius** | gelo, auroras | 500 K | 300 K | Satélites ×2 | libera o OVNI |
| 4 | **Vulcanis** | lava, rachaduras brilhando | 25 M | 15 M | Martelos e Perfuratrizes ×2 | libera o crítico de clique |
| 5 | **Aurora** | gigante gasoso roxo com anéis | 1 B | 600 M | Foguetes ×2 | **a singularidade começa a rachar: libera o Colapso (prestígio)** |
| 6 | **Abissal** | oceano escuro, bioluminescência | 50 B | 30 B | Estações ×2 | upgrades de planeta |
| 7 | **Cristalis** | cristais refletindo luz | 2.5 T | 1.5 T | Canhões ×2 e +5% de crítico | eventos raros |
| 8 | **Umbra** | planeta sombrio, lua dupla | 1 Qa | 600 T | Lanças ×2 | upgrades lendários |
| 9 | **Nebulosa Viva** | planeta envolto em nebulosa | 4 Qi | 2.4 Qi | Esferas de Dyson ×2 | última fileira da árvore |
| 10 | **Núcleo Galáctico** | centro da galáxia, céu cheio de estrelas e jatos de luz | 1 Sx | 600 Qi | toda a produção ×3 | final + modo infinito |

Notação curta: K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, depois `aa, ab, ac...`
(cabe melhor na tela que "Quatuordecilhões"; pode ter uma opção para notação científica).

**Ritmo medido** com o simulador de jornada (`npm run jornada -- 30 3 2 120`: 3 sessões de 30 min por dia,
2 cliques/s, compras gananciosas). Meta: ~10 h de jogo, zerado por volta do dia 7, com muros curtos.

| Marco | Tempo jogado | Dia |
|---|---|---|
| Planeta 5 (primeiro Colapso) | 0.5 h | 1 |
| Planeta 6 | 2.5 h | 2 |
| Planeta 7 | 3.5 h | 3 |
| Planeta 8 | 5.0 h | 4 |
| Planeta 9 | 6.2 h | 5 |
| Planeta 10 e 100% das conquistas | 10.3 h | 7 |

Muros planejados: P5→P6 e P6→P7 (~1 a 2 h cada, resolvidos com Colapsos e a árvore) e a subida final
P9→P10 (~4 h). Jogador casual (2×15 min/dia) zera com as mesmas ~10 h, no dia ~21; jogador intenso (4 h/dia), no dia 3.

---

## 3. Itens (10)

5 de clique e 5 passivos, **intercalados**: clique, passivo, clique, passivo... Cada novo item liberado
alterna o foco do jogador entre clicar e esperar, e as duas formas de jogar ficam relevantes a run inteira.
Cada item comprado **aparece em volta do planeta** (drones orbitando, satélites, foguetes decolando...).
É isso que deixa a tela viva.

| # | Item | Tipo | Custo base | Ganho base |
|---|---|---|---|---|
| 1 | Luva Magnética | 👆 Clique | 15 | +1 /clique |
| 2 | Drone Coletor | ⏱️ Passivo | 100 | 1 /s |
| 3 | Martelo de Plasma | 👆 Clique | 1 100 | +8 /clique |
| 4 | Satélite | ⏱️ Passivo | 12 000 | 40 /s |
| 5 | Perfuratriz Sísmica | 👆 Clique | 130 000 | +90 /clique |
| 6 | Foguete Cargueiro | ⏱️ Passivo | 1.4 M | 1 400 /s |
| 7 | Canhão Orbital | 👆 Clique | 15 M | +1 100 /clique |
| 8 | Estação Orbital | ⏱️ Passivo | 160 M | 50 000 /s |
| 9 | Lança Gravitacional | 👆 Clique | 1.8 B | +14 000 /clique |
| 10 | Esfera de Dyson | ⏱️ Passivo | 20 B | 2 M /s |

Valores já balanceados com o simulador (`npm run sim`): o planeta 5 chega em ~30 min para um jogador
perfeito a 2 cliques/s (~1h a 1h30 para um jogador real). O custo sobe ~×11 de um item para o próximo. Os itens de clique valem a pena no começo. Mais tarde,
continuam fortes por causa dos upgrades que dão ao clique uma % do EPS (seção 4.2).

Itens bloqueados aparecem como silhueta "???" até o jogador ter 50% do custo, o que gera curiosidade.
Botões de compra: ×1, ×10, ×100, MÁX.

---

## 4. Upgrades (62)

Compra única. Aparecem na loja quando a condição de desbloqueio é cumprida.

### 4.1 Upgrades de item (40): 4 por item

Padrão: **T1** com 1 item (+10%) · **T2** com 10 (+25%) · **T3** com 25 (×2) · **T4** com 50 (×2)
Custo: T1 = 10× o custo base, T2 = 50×, T3 = 500×, T4 = 5 000×.

| Item | T1 (+10%) | T2 (+25%) | T3 (×2) | T4 (×2) |
|---|---|---|---|---|
| 👆 Luva Magnética | Dedos de Titânio | Ímãs de Neodímio | Servo-motores | Luva Quântica |
| ⏱️ Drone Coletor | Hélices Leves | Baterias de Lítio | Enxame Coordenado | IA de Navegação |
| 👆 Martelo de Plasma | Cabo Isolado | Núcleo Superaquecido | Impacto Ressonante | Fusão Instantânea |
| ⏱️ Satélite | Painéis Dobráveis | Antena Parabólica | Rede em Constelação | Órbita Geoestacionária |
| 👆 Perfuratriz Sísmica | Brocas de Diamante | Ondas de Choque | Sonar Profundo | Ruptura Tectônica |
| ⏱️ Foguete Cargueiro | **Ponteira de Carbono** | Tanques Criogênicos | Motor de Íons | Estágio Reutilizável |
| 👆 Canhão Orbital | Lentes Focais | Capacitores Gigantes | Mira Assistida | Disparo Duplo |
| ⏱️ Estação Orbital | Módulo Habitacional | Gravidade Artificial | Docas Automáticas | Anel Rotativo |
| 👆 Lança Gravitacional | Núcleo de Nêutrons | Campo Concentrado | Pulso Gravitacional | Colapso Dirigido |
| ⏱️ Esfera de Dyson | Espelhos Coletores | Enxame de Dyson | Casca Completa | Estrela Domada |

### 4.2 Upgrades de clique (8)
| Upgrade | Efeito | Desbloqueio |
|---|---|---|
| Toque Firme | clique ×2 | 100 cliques |
| Eco Gravitacional | clique ganha +1% do EPS | 500 cliques |
| Ressonância Planetária | clique ganha +2% do EPS | 2 000 cliques |
| Toque Crítico | 5% de chance de crítico ×10 | planeta 4 |
| Crítico Supernova | críticos ×25 | 1 000 críticos |
| Ritmo Frenético | combo: cliques rápidos sobem até ×2 | 5 000 cliques |
| Combo Infinito | combo máximo vai a ×3 e cai mais devagar | 20 000 cliques |
| Dedo de Nêutron | clique ×5 | 50 000 cliques |

### 4.3 Upgrades globais (6)
| Upgrade | Efeito | Desbloqueio |
|---|---|---|
| Logística Interplanetária | produção +10% | planeta 2 |
| Rede de Comunicação | produção +15% | 100 itens no total |
| Reatores de Fusão | produção +25% | planeta 3 |
| Computação Quântica | produção ×1.5 | planeta 4 |
| Motor de Dobra | produção ×2 | planeta 6 |
| Consciência Coletiva | produção ×3 | planeta 8 |

### 4.4 Sinergias (5), liberadas no planeta 2
| Upgrade | Efeito |
|---|---|
| Relé Orbital | cada Satélite dá +1% aos Drones |
| Plataforma de Lançamento | cada Perfuratriz dá +1% aos Foguetes |
| Porto Espacial | cada Foguete dá +0.5% às Estações |
| Fundação Estelar | cada Estação dá +0.5% às Esferas de Dyson |
| Mão de Gaia | cada item passivo dá +0.1% ao clique |

### 4.4b Chuva de meteoros (evento ruim), a partir do planeta 2
A cada 3 a 5,5 min (nunca junto com o OVNI) toca um alarme e caem `8 + planeta` meteoros em ~10 s, vindos de cima e dos lados.
Tocar num meteoro o destrói e dá o valor de um clique. Cada meteoro que bate no planeta leva **3% da energia guardada,
no máximo 30 s de produção**. Os Canhões Orbitais ajudam: atiram sozinhos num meteoro a cada `3 s ÷ canhões`.
Defender todos dá **Defesa perfeita**: bônus de 30 s de produção. Não acontece com a aba escondida nem no Horizonte.

### 4.5 OVNI (3), liberados no planeta 3
Um OVNI cruza a tela de vez em quando e, se for clicado a tempo, dá uma recompensa aleatória: energia instantânea, produção ×7 por 30s ou clique ×50 por 10s.

| Upgrade | Efeito |
|---|---|
| Radar | OVNIs aparecem 20% mais |
| Tecnologia Alienígena | bônus do OVNI duram 50% mais |
| Frota Alienígena | 10% de chance de vir uma frota de vários OVNIs pequenos |

**Total: 40 + 8 + 6 + 5 + 3 = 62 upgrades.** É fácil passar de 100 adicionando um T5 (100 itens)
e um T6 (200 itens) para cada item.

---

## 5. Prestígio: o Colapso (entrar no buraco negro)

A ideia: toda a energia acumulada fica pesada demais e **a singularidade se rompe**. Um buraco negro se
abre, engole o sistema e o jogador cai lá dentro. **Do outro lado do horizonte fica a árvore de melhorias
permanentes.** Ao sair, um universo novo nasce.

**Regras**
- Liberado ao chegar no **planeta 5** pela primeira vez.
- A partir daí aparece no canto do planeta uma **rachadura brilhante**, que cresce conforme a Matéria Escura
  disponível aumenta. É um aviso visual de que dá para colapsar.
- O botão mostra em tempo real "Romper a singularidade: +N Matéria Escura".
- Reseta: energia, itens, upgrades normais e planeta (volta ao 1).
- Mantém: Matéria Escura, árvore de melhorias, conquistas e estatísticas.

### 5.1 Animação de entrada (~4s; ~2s nas próximas vezes; pular com clique depois da 1ª vez)

| Tempo | O que acontece |
|---|---|
| 0.0s | Confirmação "Tem certeza? A singularidade vai se romper." Ao confirmar, a música abafa (filtro grave) |
| 0.0 a 0.8s | A rachadura se abre no espaço com som de vidro trincando e tremor de tela crescente |
| 0.8 a 1.8s | O buraco negro nasce: disco de acreção girando e lente gravitacional distorcendo as estrelas ao redor |
| 1.8 a 3.0s | Tudo é puxado em espiral para o centro: itens em órbita, OVNI e por último o planeta, que se estica ("espaguetificação") |
| 3.0 a 3.6s | A câmera mergulha: zoom no centro, as estrelas viram riscos de luz e a tela fica preta |
| 3.6 a 4.0s | Silêncio. A Matéria Escura ganha cai na tela como partículas roxas e soma no contador |

### 5.2 Dentro do buraco negro: o Horizonte
- Tela própria, escura, com o disco de acreção girando devagar **ao redor** da árvore. Você está no centro.
- A árvore aparece **nó a nó**, acendendo do centro para fora na primeira vez.
- Comprar um nó: a estrela acende, as linhas até os vizinhos pulsam e o disco gira mais rápido por um instante.
- Contador de Matéria Escura no topo e o botão **"Renascer"** embaixo.
- Fora do buraco negro, a árvore pode ser vista pela aba "Horizonte", só para consulta. **Comprar só lá dentro**,
  para o momento do colapso ser especial.

### 5.3 Animação de saída: Renascer (~2s)
O ponto central explode num **flash branco** (um buraco branco, ou Big Bang). Poeira colorida se junta, gira
e forma a Terra Nova. A interface volta com fade e a música retorna.

### 5.4 Árvore de melhorias (27 nós em 7 ramos, comprados com Matéria Escura)

Cada ramo é uma corrente saindo do centro: um nó exige o anterior. A tela do Horizonte dá para
arrastar e aproximar (rodinha do mouse, pinça no celular, botões + / − / centralizar). Clicar num nó
abre o cartão de detalhes embaixo; clicar de novo (ou no botão) compra.

| Ramo | Nó | Efeito | Níveis |
|---|---|---|---|
| **Produção** | Herança Estelar | +10% produção por nível | 20 |
| | Gravidade Escura | +25% no multiplicador de cada planeta | 3 |
| | Eco do Horizonte | ×2 produção nos primeiros 10 min da run | 1 |
| | Poder Residual | o bônus da Matéria Escura guardada fica com o dobro da força | 1 |
| **Clique** | Memória Muscular | clique ×2 por nível | 5 |
| | Instinto Crítico | +2% de chance de crítico por nível | 5 |
| | Auto-clicker | 1 / 3 / 5 / 10 cliques automáticos por segundo | 4 |
| **Economia** | Kit Inicial | começa com 10 Luvas e 10 Drones | 1 |
| | Engenharia Eficiente | itens 5% mais baratos por nível | 5 |
| | Patentes | mantém os upgrades T1 após o Colapso | 1 |
| | Juros Cósmicos | ganha 1% da energia atual a cada minuto (com limite) | 3 |
| **Facilitadores** | Compra em Lote | libera o botão "Comprar todos" nos upgrades (do mais barato ao mais caro) | 1 |
| | Dedo Incansável | segurar o planeta solta 5 / 10 / 20 cliques por segundo | 3 |
| | Agentes Cósmicos | cada nível contrata o agente de um item (na ordem da loja) | 10 |
| | Gerente de Upgrades | compra o upgrade mais barato: 1 por hora / 1 a cada 30 min / assim que der | 3 |
| | Raio Trator | OVNIs são capturados sozinhos (o mais forte do ramo) | 1 |
| **Ponto de Partida** | Base em Rubra | cada run começa no planeta 2 | 1 |
| | Base em Glacius | começa no planeta 3 | 1 |
| | Base em Vulcanis | começa no planeta 4 | 1 |
| | Base em Aurora | começa no planeta 5, já com o Colapso liberado | 1 |
| **Descanso** | Ganho Offline | ganha 20 / 30 / 40 / 50% da produção offline (sem o nó: 10%) | 4 |
| | Tempo Offline | limite offline de 2h → 4h → 8h → 24h | 3 |
| **Cosmos** | Sinal para o Espaço | +15% de OVNIs por nível | 3 |
| | Abdução Sortuda | OVNIs nunca dão a pior recompensa | 1 |
| | Colecionador | cada conquista dá +2% de produção em vez de +1% | 1 |
| | Horizonte de Eventos | libera o planeta 10 e o final | 1 |

**Agentes e gerente são configuráveis** no painel "Agentes Cósmicos" (botão no menu da esquerda, aparece
depois de contratar o primeiro). Cada agente tem: ligado/desligado, "até" (para de comprar ao chegar
nessa quantidade; 0 = sem limite) e "gasta" (quanto da energia atual pode usar por compra: 10%, 25%,
50% ou tudo). Cada agente compra até 10 unidades por segundo. O gerente tem ligado/desligado e "gasta".

### 5.5 Zerar o jogo (100% das conquistas)

As 69 conquistas cobrem tudo: 150 de cada item, todos os planetas, 250 OVNIs, 20 Colapsos, os 62 upgrades
ao mesmo tempo ("Tecnologia Total") e a árvore inteira no nível máximo ("Mestre do Horizonte").
Ao fazer a última:

1. O planeta racha (trincas brilhando, tremor crescente), explode e a onda de choque arremessa os itens para longe.
2. Clarão branco, e entra a tela **Você zerou o Planet Clicker!**: agradecimento, **tempo para zerar**
   (tempo de jogo, no formato 4h 07m 42s), recorde pessoal, estatísticas e um botão para copiar o tempo.
3. Opções: **Continuar jogando** (um planeta novo se forma e tudo segue) ou **Começar do zero**
   (partida nova sem nenhum prestígio; ficam só as opções e os recordes).

Para speedrun: abrir o menu de debug marca a partida, e o tempo dela não vale como recorde.
O debug tem "Liberar todas as conquistas" e "Ver o final de novo" para testar.

---

## 6. Sistemas extras que deixam o jogo divertido

- **Conquistas** (~40): "1000 cliques", "100 Drones", "chegar a Vulcanis", "colapsar em menos
  de 15 min"... Cada uma dá +1% de produção (ou mais, com o nó Colecionador).
- **Estatísticas**: cliques totais, críticos, energia da vida toda, tempo jogado, número de Colapsos.
- **Ganho offline**: ao voltar, aparece "Enquanto você estava fora, seus drones coletaram X ⚡".
- **Notícias** no rodapé: frases engraçadas que mudam conforme o progresso ("Perfuratriz encontra fóssil de
  batata em Rubra").

---

## 7. Como deixar bonito, dinâmico e divertido

O que faz um clicker parecer bom é o feedback de cada ação ("game feel" ou "juice"). Prioridade:

### 7.1 O planeta (é o herói da tela)
- **Planeta procedural com shader (PixiJS)**: um fragment shader com ruído (noise) desenhando a superfície
  numa esfera falsa, com rotação, sombra no lado escuro, nuvens numa segunda camada e brilho de atmosfera
  na borda. Os 10 planetas são **o mesmo shader com paletas e parâmetros diferentes** (cor, escala do ruído,
  anéis, lava brilhante, cristais...). É muito visual, dá pouco trabalho e não precisa desenhar nenhum sprite.
  O gerador "Pixel Planet Generator" (Deep-Fold, itch.io, código aberto) é uma ótima referência de estilo.
- **Fundo**: campo de estrelas com parallax (2 ou 3 camadas em velocidades diferentes) + nebulosa
  (shader de ruído) com a cor do planeta atual.
- **Itens orbitando**: cada item comprado vira um sprite pequeno girando em órbita
  (limite visual de ~20 por tipo; o resto vira um número "×143" na órbita).

### 7.2 Feedback do clique
1. O planeta "afunda" e volta (tween de escala 1.0 → 0.92 → 1.05 → 1.0, ~0.15s, com GSAP)
2. Número flutuante "+123" que sobe e some, com pequena variação aleatória de posição
3. Partículas saindo do ponto clicado (`@pixi/particle-emitter` ou um sistema simples próprio)
4. Som curto com **pitch aleatório** (0.9 a 1.1, `rate` do Howler) para não cansar
5. Crítico: número maior e amarelo, pequeno tremor de tela, som diferente

### 7.3 Interface
- **Tema escuro espacial** com **variáveis CSS** em `:root` (`--cor-fundo`, `--cor-destaque`...): um só lugar
  define cor, fonte e borda. Cada planeta troca algumas variáveis (`body[data-planeta="3"]`) e a tela toda
  muda de cor com `transition`.
- Paleta: fundo `#0B0E1A`, painéis `#151A2E`, destaque ciano `#4FD1FF`, dourado `#FFC857` para
  raro/prestígio, roxo `#9B5DE5` para Matéria Escura.
- Fontes (gratuitas, Google Fonts): **Orbitron** ou **Exo 2** nos títulos e números, **Inter** no texto.
- Ícones: **Lucide** ou **Game-icons.net** (enorme, perfeito para 62 upgrades diferentes; licença CC BY,
  basta dar os créditos). Sons: **Kenney.nl** (CC0, grátis).
- Painéis com efeito de vidro (`backdrop-filter: blur()`) por cima do fundo estrelado.
- Contador de energia **animado** (os dígitos sobem rapidamente até o valor, em vez de saltar).
- Item que dá para comprar **brilha**; os outros ficam opacos. Barra de progresso até o próximo upgrade.
- Tooltips mostrando "esse item produz X% da sua produção total".
- Layout: planeta no centro, loja de itens à direita, upgrades em grade de ícones acima da loja,
  barra de planeta e progresso no topo, abas (Loja / Horizonte / Conquistas / Estatísticas).
  No celular: planeta em cima, loja embaixo em abas.

### 7.4 Itens interagindo com o planeta
Todo item comprado **aparece na cena e faz algo que combina com ele**. Os de clique reagem aos seus cliques;
os passivos trabalham sozinhos o tempo todo. Quanto mais itens, mais coisas visíveis (até um limite por tipo,
crescendo devagar: 1, 2, 3... até ~8, para a cena ficar cheia mas legível).

| Item | Na cena | O que faz |
|---|---|---|
| 👆 Luva Magnética | luvas flutuando em volta do planeta | a cada clique seu, uma luva dá um "peteleco" no planeta (avança, bate, volta) |
| ⏱️ Drone Coletor | drones pequenos voando rente à superfície | descem até o planeta, coletam (faísca) e sobem de novo, sem parar |
| 👆 Martelo de Plasma | martelo brilhante acima do planeta | a cada 10 cliques, desce com uma pancada e uma onda de choque circular |
| ⏱️ Satélite | satélites em órbita, com luz piscando | giram em órbitas inclinadas e, às vezes, varrem o planeta com um feixe |
| 👆 Perfuratriz Sísmica | brocas cravadas na borda do planeta | vibram e soltam detritos a cada clique |
| ⏱️ Foguete Cargueiro | plataforma na superfície | foguetes decolam com rastro de fogo, somem no fundo e voltam |
| 👆 Canhão Orbital | canhão parado em órbita alta | a cada 25 cliques, dispara um laser no planeta |
| ⏱️ Estação Orbital | estação grande girando ao fundo | naves pequenas fazem ida e volta entre a estação e o planeta |
| 👆 Lança Gravitacional | anel de energia ao redor do planeta | a cada 50 cliques, solta um pulso que distorce o espaço (onda) |
| ⏱️ Esfera de Dyson | estrela distante no fundo, sendo coberta por painéis | a casca fecha conforme você compra mais, e um feixe de luz vai da estrela ao planeta |

Todos os elementos são desenhados por código (formas vetoriais do PixiJS), sem precisar de imagens.

### 7.5 Momentos especiais
- **Novo planeta**: zoom out, "warp" de estrelas esticando, zoom in no planeta novo, nome com fade.
- **Colapso e Renascer**: as animações das seções 5.1 a 5.3.
- **Upgrade comprado**: ícone pulsa e um flash percorre o item afetado.

---

## 8. Arquitetura técnica

### 8.1 Stack escolhida

| Peça | Ferramenta | Por quê |
|---|---|---|
| Build | **Vite** | servidor instantâneo, recarrega ao salvar, build otimizado para publicar |
| Linguagem | **TypeScript** | com 60+ upgrades e várias fórmulas, os tipos pegam erros antes de rodar |
| Interface | **Svelte 5** | leve e rápido para números que mudam o tempo todo; menos código que React |
| Gráficos | **PixiJS 8** | WebGL: shader do planeta, milhares de partículas e sprites em órbita a 60 fps |
| Animação | **GSAP** | tweens e timelines para cliques, transições de planeta e Colapso (grátis) |
| Áudio | **Howler.js** | sons simultâneos, pitch, volume, e resolve as regras de áudio dos navegadores |
| Save | `localStorage` + **lz-string** | save compacto e exportável como texto |
| Testes | **Vitest** | testar as fórmulas da economia e rodar a simulação de balanceamento |
| Deploy | **GitHub Pages** (GitHub Actions) + itch.io | publica sozinho a cada push na `main` |

**Por que não um motor de jogo (Phaser, Godot)?** Um clicker é 70% interface: listas, abas, tooltips,
botões, números. HTML/CSS faz isso muito melhor (texto nítido, responsivo, acessível) do que desenhar
menus dentro de um canvas. A divisão ideal é: **Svelte cuida dos menus e o PixiJS cuida do "palco"**
(planeta, fundo, partículas, OVNI). O Godot na Web também gera um download pesado (dezenas de MB)
e demora para abrir, o que é ruim para um jogo casual de navegador.

### 8.2 Camadas
```
┌───────────────────────────────────────────────┐
│ Svelte (DOM): HUD, loja, upgrades, abas,      │  lê o estado e chama ações
│ tooltips, modais                              │
├───────────────────────────────────────────────┤
│ PixiJS (canvas): planeta, estrelas, órbitas,  │  reage a eventos (clique, compra,
│ partículas, números flutuantes, OVNI          │  novo planeta, supernova)
├───────────────────────────────────────────────┤
│ Core (TypeScript puro, sem DOM):              │  estado, fórmulas, loop, save
│ estado + economia + loop + save               │  → testável no Vitest e no Node
└───────────────────────────────────────────────┘
```
O core **não sabe** que existe tela. Isso permite rodar a simulação de balanceamento no Node
sem abrir o navegador.

### 8.3 Dados separados do código
Itens, upgrades, planetas, nós de prestígio e conquistas ficam em arquivos de dados tipados.
Os 62 upgrades são só dados, sem uma linha de lógica por upgrade:

```ts
// src/data/upgrades.ts
export const UPGRADES: UpgradeDef[] = [
  {
    id: 'ponteira_carbono',
    nome: 'Ponteira de Carbono',
    descricao: 'Foguetes 10% mais eficientes.',
    icone: 'rocket',
    custo: 14_000_000,   // T1 = 10× o custo base do Foguete
    efeito: { tipo: 'MULT_ITEM', item: 'foguete', valor: 1.10 },
    desbloqueio: { tipo: 'QTD_ITEM', item: 'foguete', qtd: 1 },
  },
  // ...
];

type Efeito =
  | { tipo: 'MULT_ITEM'; item: ItemId; valor: number }
  | { tipo: 'MULT_CLIQUE' | 'MULT_GLOBAL' | 'CLIQUE_PCT_EPS' | 'CHANCE_CRIT' | 'MULT_CRIT'; valor: number }
  | { tipo: 'SINERGIA'; origem: ItemId; alvo: ItemId; porUnidade: number }
  | { tipo: 'COMBO' | 'FREQ_OVNI' | 'DURACAO_OVNI'; valor: number };
```
Com o tipo `Efeito` assim, o TypeScript avisa se faltar algum campo em qualquer um dos 62 upgrades.

### 8.4 Estrutura de pastas
```
index.html
src/
  main.ts               # monta o Svelte, inicia o Pixi, carrega o save, liga o loop
  core/
    estado.ts           # o estado do jogo (um único objeto serializável)
    economia.ts         # TODAS as fórmulas: custo, EPS, clique, prestígio
    loop.ts             # requestAnimationFrame + delta time + ticks fixos
    save.ts             # salvar/carregar, versão + migrações, exportar/importar
    eventos.ts          # emissor de eventos tipado (clique, compra, planeta, supernova)
    formatar.ts         # 1.23 M, 4.56 Qa, aa, ab...
  data/                 # itens.ts, upgrades.ts, planetas.ts, prestigio.ts, conquistas.ts
  palco/                # PixiJS
    palco.ts            # cria a Application e as camadas
    planeta.ts + planeta.frag
    estrelas.ts  orbitas.ts  particulas.ts  numeros.ts  ovni.ts  transicoes.ts
    buraco-negro.ts + lente.frag   # colapso, disco de acreção, distorção das estrelas
  ui/                   # Svelte
    App.svelte  Hud.svelte  Loja.svelte  ItemLinha.svelte  Upgrades.svelte
    Horizonte.svelte  Conquistas.svelte  Estatisticas.svelte  Tooltip.svelte  Opcoes.svelte
  audio/sons.ts
  estilos/tema.css      # variáveis CSS: cores, fontes, raios, sombras
public/
  sons/  fontes/  icones/
tests/
  economia.test.ts
  simulacao.ts          # simula um jogador e imprime o tempo até cada planeta
```

### 8.5 Regras
- **Um único objeto de estado e um único save**, com campo `versao` para migrar saves antigos.
- **Só o `economia.ts` faz conta.** A interface e o palco só leem e mostram.
- **Loop com `requestAnimationFrame` e delta time**; os textos da tela atualizam no máximo ~10× por segundo.
- **Ganho offline**: guardar `Date.now()` no save e, ao abrir, calcular o tempo fora
  (o mesmo cálculo cobre a aba em segundo plano, onde o navegador desacelera o loop).
- Recalcular multiplicadores só quando algo é comprado (cache).
- Salvar a cada 30s e no evento `visibilitychange`.
- Debug só em desenvolvimento (`import.meta.env.DEV`): dar energia, velocidade ×10, pular planeta.
- Opções: volume, notação de números, reduzir animações (respeitar `prefers-reduced-motion`).
- Responsivo desde o início: no celular, planeta em cima e loja embaixo em abas.

---

## 9. Roteiro de desenvolvimento

| Fase | Entrega | Resultado |
|---|---|---|
| **0. Base** | limpar a branch, criar o projeto Vite + Svelte + TS, Pixi, deploy no GitHub Pages | publicado desde o dia 1 |
| **1. Núcleo** | estado, economia (com testes), loop, clique, 3 itens, formatação, save | dá pra jogar |
| **2. Conteúdo** | 10 itens, 62 upgrades em `src/data`, loja completa | profundidade |
| **3. Planetas** | shader do planeta, 10 paletas, fundo, transição entre planetas | progressão visual |
| **4. Juice** | partículas, números flutuantes, sons, tema da UI, itens orbitando | o jogo fica gostoso |
| **5. Prestígio** | Colapso (animações de entrada e saída), tela do Horizonte, árvore com 20 nós | longo prazo |
| **6. Extras** | OVNI, conquistas, estatísticas, offline, notícias | retenção |
| **7. Balanceamento** | rodar `simulacao.ts`, ajustar os números | ritmo certo |
| **8. Lançamento** | polimento, itch.io | lançamento |

**Dica de balanceamento**: o `tests/simulacao.ts` simula um jogador que sempre compra a opção de melhor
custo-benefício e imprime em quanto tempo chega a cada planeta. Ajuste os números até bater as metas da
seção 2. Como o core não depende da tela, a simulação de 2 horas de jogo roda em menos de um segundo.
