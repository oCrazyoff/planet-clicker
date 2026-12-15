export type ItemId =
  | 'luva'
  | 'drone'
  | 'martelo'
  | 'satelite'
  | 'perfuratriz'
  | 'foguete'
  | 'canhao'
  | 'estacao'
  | 'lanca'
  | 'dyson';

export type TipoItem = 'clique' | 'passivo';

export interface ItemDef {
  id: ItemId;
  nome: string;
  tipo: TipoItem;
  custoBase: number;
  ganhoBase: number;
  icone: string;
  descricao: string;
}

export type Efeito =
  | { tipo: 'MULT_ITEM'; item: ItemId; valor: number }
  | { tipo: 'SINERGIA'; origem: ItemId; alvo: ItemId; porUnidade: number }
  | {
      tipo:
        | 'MULT_CLIQUE'
        | 'MULT_GLOBAL'
        | 'CLIQUE_PCT_EPS'
        | 'CHANCE_CRIT'
        | 'MULT_CRIT'
        | 'COMBO_MAX'
        | 'COMBO_LENTO'
        | 'FREQ_OVNI'
        | 'DURACAO_OVNI'
        | 'FROTA_OVNI'
        | 'CLIQUE_POR_PASSIVO';
      valor: number;
    };

export type Desbloqueio =
  | { tipo: 'QTD_ITEM'; item: ItemId; qtd: number }
  | { tipo: 'CLIQUES'; qtd: number }
  | { tipo: 'CRITICOS'; qtd: number }
  | { tipo: 'PLANETA'; planeta: number }
  | { tipo: 'TOTAL_ITENS'; qtd: number }
  | { tipo: 'TODOS'; condicoes: Desbloqueio[] };

export type CategoriaUpgrade = 'item' | 'clique' | 'global' | 'sinergia' | 'ovni';

export interface UpgradeDef {
  id: string;
  nome: string;
  descricao: string;
  icone: string;
  categoria: CategoriaUpgrade;
  custo: number;
  efeito: Efeito;
  desbloqueio: Desbloqueio;
  /** Nível (1 a 4) para upgrades de item. */
  tier?: number;
}

export interface PlanetaVisual {
  /** Quatro cores da superfície, da mais baixa para a mais alta (hex). */
  cores: [string, string, string, string];
  atmosfera: string;
  /** Altura (0 a 1) abaixo da qual é "oceano" (usa as duas primeiras cores). */
  agua: number;
  escala: number;
  nuvens: number;
  /** 0 a 1: rachaduras brilhantes (lava, cristais). */
  brilho: number;
  corBrilho: string;
  aneis: number;
  corAnel: string;
  rotacao: number;
  semente: number;
  /** Faixas horizontais (gigantes gasosos). */
  faixas: number;
}

export interface PlanetaDef {
  indice: number;
  nome: string;
  tema: string;
  energiaNecessaria: number;
  novidade: string;
  /** Bônus que o planeta dá enquanto você está nele ou além (vale até o Colapso). */
  bonus: string;
  efeitos: Efeito[];
  corDestaque: string;
  corFundo: string;
  visual: PlanetaVisual;
}

export type NoId =
  | 'nucleo'
  | 'heranca'
  | 'residual'
  | 'gravidade'
  | 'eco'
  | 'memoria'
  | 'instinto'
  | 'autoclicker'
  | 'engenharia'
  | 'kit'
  | 'atalho'
  | 'baseGlacius'
  | 'baseVulcanis'
  | 'baseAurora'
  | 'patentes'
  | 'juros'
  | 'compraLote'
  | 'segurar'
  | 'agentes'
  | 'gerente'
  | 'raioTrator'
  | 'offline'
  | 'tempoOffline'
  | 'sinal'
  | 'abducao'
  | 'colecionador'
  | 'horizonte';

export type Ramo = 'centro' | 'producao' | 'clique' | 'economia' | 'automacao' | 'cosmos' | 'facilitadores' | 'partida';

export interface NoPrestigioDef {
  id: NoId;
  nome: string;
  descricao: string;
  ramo: Ramo;
  niveisMax: number;
  custo: (nivel: number) => number;
  requer?: NoId;
  /** Planeta máximo que precisa ter sido alcançado na vida. */
  planetaMin?: number;
  icone: string;
}

export type CondicaoConquista =
  | { tipo: 'QTD_ITEM'; item: ItemId; qtd: number }
  | { tipo: 'CLIQUES_VIDA'; qtd: number }
  | { tipo: 'CRITICOS_VIDA'; qtd: number }
  | { tipo: 'PLANETA'; planeta: number }
  | { tipo: 'COLAPSOS'; qtd: number }
  | { tipo: 'OVNIS'; qtd: number }
  | { tipo: 'ENERGIA_VIDA'; qtd: number }
  | { tipo: 'COLAPSO_RAPIDO'; segundos: number }
  | { tipo: 'TODOS_UPGRADES' }
  | { tipo: 'ARVORE_COMPLETA' };

export interface ConquistaDef {
  id: string;
  nome: string;
  descricao: string;
  icone: string;
  condicao: CondicaoConquista;
}
