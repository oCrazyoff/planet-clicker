/**
 * Notas de atualização ("Novidades"), da mais nova para a mais antiga.
 * Toda atualização publicada ganha uma entrada aqui, no topo: quem já jogava vê a janela
 * de novidades uma vez ao abrir o jogo, e a versão aparece nas Opções.
 */
export type TipoNovidade = 'novo' | 'melhoria' | 'correcao';

export interface Atualizacao {
  versao: string;
  /** AAAA-MM-DD */
  data: string;
  resumo: string;
  itens: { tipo: TipoNovidade; texto: string }[];
}

export const NOVIDADES: Atualizacao[] = [
  {
    versao: '2.7.2',
    data: '2026-12-16',
    resumo: 'Os números dos cliques não cobrem mais a constelação.',
    itens: [
      { tipo: 'correcao', texto: 'Os números que voam ao clicar (ganho e crítico) agora passam por baixo do cartão da constelação, sem atrapalhar a ver as estrelas' },
    ],
  },
  {
    versao: '2.7.1',
    data: '2026-12-16',
    resumo: 'No celular a constelação agora aparece num cartão no meio da tela.',
    itens: [
      { tipo: 'melhoria', texto: 'No celular a constelação sempre aparece grande, num cartão escuro no meio da tela, fácil de achar e de ligar' },
    ],
  },
  {
    versao: '2.7.0',
    data: '2026-12-16',
    resumo: 'Quem tem o Raio Trator ganhou um ajudante: um ET que derruba os OVNIs a tiros.',
    itens: [
      { tipo: 'novo', texto: 'Depois de comprar o Raio Trator no Horizonte, um ET sobe no planeta quando chegam OVNIs e atira neles com uma pistolinha de raio' },
      { tipo: 'novo', texto: 'Na onda de OVNIs o ET pega duas pistolas e atira bem mais rápido, alternando as mãos' },
    ],
  },
  {
    versao: '2.6.1',
    data: '2026-12-16',
    resumo: 'A mensagem do Núcleo Galáctico agora explica que, para zerar o jogo, falta completar todas as conquistas.',
    itens: [
      { tipo: 'correcao', texto: 'Ao chegar no último planeta, a mensagem dizia que o jogo tinha terminado e virado infinito. Agora ela avisa que o jogo só termina com todas as conquistas e mostra quantas você já tem' },
    ],
  },
  {
    versao: '2.6.0',
    data: '2026-12-16',
    resumo: 'Agora dá para ver todas as atualizações do jogo nas Opções.',
    itens: [
      { tipo: 'novo', texto: 'Histórico de atualizações nas Opções: lista todas as versões, da mais nova para a mais antiga, com a data e o que cada uma trouxe' },
      { tipo: 'melhoria', texto: 'Toque numa versão do histórico para abrir ou fechar a lista de novidades dela' },
      { tipo: 'correcao', texto: 'Abrir as Opções não trava mais por um instante' },
    ],
  },
  {
    versao: '2.5.2',
    data: '2026-12-16',
    resumo: 'O Gerente de Upgrades ficou mais rápido: no nível máximo compra vários upgrades de uma vez.',
    itens: [
      { tipo: 'correcao', texto: 'Ao melhorar o Gerente de Upgrades no Horizonte, ele continuava esperando o tempo do nível antigo (por exemplo, 1 hora). Agora a espera encurta na hora, e no nível máximo ele compra assim que der' },
      { tipo: 'melhoria', texto: 'No nível máximo, o Gerente compra de uma vez todos os upgrades que cabem no quanto ele pode gastar, em vez de um por segundo' },
    ],
  },
  {
    versao: '2.5.1',
    data: '2026-12-16',
    resumo: 'A gaveta da loja no celular voltou a deslizar ao abrir e fechar.',
    itens: [
      { tipo: 'correcao', texto: 'A gaveta da loja no celular tinha perdido a animação de abrir e fechar; agora ela desliza de novo' },
    ],
  },
  {
    versao: '2.5.0',
    data: '2026-12-16',
    resumo: 'Os Agentes Cósmicos e o Gerente guardam energia para a viagem ao próximo planeta.',
    itens: [
      { tipo: 'melhoria', texto: 'Quando um planeta novo é descoberto, os agentes e o gerente deixam guardado o preço da viagem e só gastam o que passar disso. Assim dá para comprar o planeta sem precisar desligar ninguém' },
      { tipo: 'melhoria', texto: 'O menu dos Agentes mostra quanta energia está sendo guardada e para qual planeta' },
    ],
  },
  {
    versao: '2.4.6',
    data: '2026-12-16',
    resumo: 'A constelação ficou fácil de achar, no computador e no celular.',
    itens: [
      { tipo: 'melhoria', texto: 'A constelação aparece nos cantos livres do céu, longe do planeta e dos itens, usando a tela toda (até onde ficava a loja)' },
      { tipo: 'melhoria', texto: 'No celular ela aparece maior e as estrelas ficaram mais fáceis de tocar' },
      { tipo: 'correcao', texto: 'A constelação não fica mais escondida atrás do planeta e dos itens' },
    ],
  },
  {
    versao: '2.4.5',
    data: '2026-12-16',
    resumo: 'O aviso de planeta novo ficou fácil de ler.',
    itens: [
      { tipo: 'correcao', texto: 'O nome do planeta novo e a frase de chegada aparecem num cartão escuro, sem se misturar com o planeta e os itens em volta' },
    ],
  },
  {
    versao: '2.4.4',
    data: '2026-12-16',
    resumo: 'Os botões do Horizonte não ficam mais escuros depois de tocar no celular.',
    itens: [
      { tipo: 'correcao', texto: 'No celular, o botão de comprar melhorias do Horizonte ficava escuro depois do toque, como se não desse para comprar. Agora ele continua roxo enquanto você tiver Matéria Escura' },
      { tipo: 'correcao', texto: 'Os outros botões coloridos e as bolinhas da árvore também não ficam mais presos no efeito de "passar o mouse" depois do toque' },
    ],
  },
  {
    versao: '2.4.3',
    data: '2026-12-16',
    resumo: 'Durante os eventos a tela fica limpa para você pegar tudo.',
    itens: [
      { tipo: 'melhoria', texto: 'Na chuva de meteoros, na constelação e na escolha da aurora, a energia, a loja e os botões somem por um tempo, liberando a tela inteira' },
      { tipo: 'correcao', texto: 'Meteoros não ficam mais escondidos atrás do painel do planeta ou da loja, sem dar para tocar neles' },
    ],
  },
  {
    versao: '2.4.2',
    data: '2026-12-16',
    resumo: 'As nebulosas grandes ficaram nítidas, sem aquele borrado.',
    itens: [
      { tipo: 'melhoria', texto: 'Nebulosas com muito mais detalhe: os filamentos de gás continuam finos e bonitos mesmo quando ela ocupa a tela toda' },
      { tipo: 'melhoria', texto: 'A qualidade se ajusta ao tamanho da tela e as nebulosas são preparadas aos poucos, sem travar o jogo no celular' },
    ],
  },
  {
    versao: '2.4.1',
    data: '2026-12-16',
    resumo: 'A gaveta da loja no celular ficou mais simples de abrir e fechar.',
    itens: [
      { tipo: 'melhoria', texto: 'A alça da gaveta voltou a ser a barrinha discreta, sem ficar grudada nos botões de Itens e Upgrades' },
      { tipo: 'melhoria', texto: 'Arrastar a alça agora só abre (para cima) ou fecha (para baixo) a gaveta, sem ela parar no meio do caminho' },
    ],
  },
  {
    versao: '2.4.0',
    data: '2026-12-16',
    resumo: 'Constelações aparecem no céu! Ligue as estrelas e ganhe prêmios.',
    itens: [
      { tipo: 'novo', texto: 'Evento constelação: de vez em quando um desenho de estrelas aparece no fundo. Toque ou arraste o dedo de estrela em estrela para ligar tudo antes que ela suma' },
      { tipo: 'novo', texto: 'Completar a constelação dá prêmio igual ao do OVNI: energia, produção turbinada ou cliques turbinados' },
      { tipo: 'novo', texto: '9 constelações diferentes, cada uma com seu nome, na cor do planeta' },
      { tipo: 'melhoria', texto: 'Constelações completas aparecem nas Estatísticas' },
    ],
  },
  {
    versao: '2.3.0',
    data: '2026-12-16',
    resumo: 'O espaço ficou mais bonito: nebulosas aparecem e somem no fundo da tela.',
    itens: [
      { tipo: 'novo', texto: 'Nebulosas de vários tamanhos surgem aos poucos no fundo, às vezes mais de uma ao mesmo tempo' },
      { tipo: 'melhoria', texto: 'As nebulosas usam as cores de cada planeta e do fundo, então cada planeta tem o seu céu' },
    ],
  },
  {
    versao: '2.2.0',
    data: '2026-12-16',
    resumo: 'Chegou a aurora boreal! Absorva a energia dela e torça: verde é sorte, vermelha é azar.',
    itens: [
      { tipo: 'novo', texto: 'Evento aurora boreal (a partir do planeta 2): escolha absorver ou ignorar' },
      { tipo: 'novo', texto: 'Aurora verde: produção ×2, clique ×5, cristais de luz para tocar ou 20% de desconto na loja' },
      { tipo: 'novo', texto: 'Aurora vermelha: tempestade solar (satélites e foguetes param), interferência (cliques pela metade) ou sobrecarga (perde um pouco de energia)' },
      { tipo: 'melhoria', texto: 'Auroras absorvidas aparecem nas Estatísticas' },
    ],
  },
  {
    versao: '2.1.1',
    data: '2026-12-15',
    resumo: 'A loja do celular ficou mais fácil de abrir, fechar e ajustar.',
    itens: [
      { tipo: 'melhoria', texto: 'Loja do celular com botão de setinha para abrir e fechar' },
      { tipo: 'novo', texto: 'Arraste a barra da loja para cima ou para baixo para escolher o tamanho (ele fica salvo)' },
      { tipo: 'correcao', texto: 'No Horizonte, a Matéria Escura não fica mais escondida atrás da explicação da melhoria' },
    ],
  },
  {
    versao: '2.1.0',
    data: '2026-12-15',
    resumo: 'Chegou a chuva de meteoros! Defenda o seu planeta e não perca energia.',
    itens: [
      { tipo: 'novo', texto: 'Evento chuva de meteoros (a partir do planeta 2): toque nos meteoros antes que atinjam o planeta' },
      { tipo: 'novo', texto: 'Canhões Orbitais giram e atiram sozinhos nos meteoros' },
      { tipo: 'novo', texto: 'Tela de carregamento ao abrir o jogo' },
      { tipo: 'novo', texto: 'Janela de novidades a cada atualização e versão do jogo nas Opções' },
      { tipo: 'melhoria', texto: 'Bolinha de alerta na aba Itens do celular quando dá para comprar algo' },
      { tipo: 'melhoria', texto: 'Meteoros destruídos aparecem nas Estatísticas' },
      { tipo: 'correcao', texto: 'Satélites não passam mais por baixo das bases dos foguetes' },
    ],
  },
];

export const VERSAO_ATUAL = NOVIDADES[0].versao;

/** Atualizações que o jogador ainda não viu (só a mais recente se a versão vista for desconhecida). */
export function novidadesDesde(versaoVista: string): Atualizacao[] {
  const i = NOVIDADES.findIndex((n) => n.versao === versaoVista);
  if (i === 0) return [];
  return i < 0 ? NOVIDADES.slice(0, 1) : NOVIDADES.slice(0, i);
}
