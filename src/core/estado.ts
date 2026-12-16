import type { ItemId, NoId } from './tipos';
import { IDS_ITENS } from '../data/itens';

export const VERSAO_SAVE = 1;

/** desconto: multiplica os preços; tempestade: satélites e foguetes param; sobrecarga: a energia oscila. */
export type TipoBuff = 'producao' | 'clique' | 'desconto' | 'tempestade' | 'sobrecarga';

export interface Buff {
  tipo: TipoBuff;
  mult: number;
  restante: number;
  total: number;
}

export interface Opcoes {
  volume: number;
  musica: number;
  notacao: 'curta' | 'cientifica';
  reduzirAnimacoes: boolean;
  /** Menu de debug liberado. */
  debug: boolean;
}

export interface Estatisticas {
  cliquesRun: number;
  cliquesVida: number;
  criticosRun: number;
  criticosVida: number;
  ovnis: number;
  /** Meteoros destruídos na vida toda. */
  meteoros: number;
  /** Constelações completadas na vida toda. */
  constelacoes: number;
  /** Auroras boreais absorvidas na vida toda. */
  auroras: number;
  tempoJogado: number;
  tempoRun: number;
  melhorColapso: number | null;
  maiorClique: number;
}

/** Agente Cósmico: compra um item sozinho. */
export interface ConfigAgente {
  ativo: boolean;
  /** Para de comprar ao chegar nessa quantidade (0 = sem limite). */
  meta: number;
  /** Fração da energia atual que ele pode gastar por compra (0.1 a 1). */
  gasto: number;
}

/** Gerente de Upgrades: compra o upgrade mais barato de tempos em tempos. */
export interface ConfigGerente {
  ativo: boolean;
  gasto: number;
  /** Segundos até poder comprar o próximo upgrade. */
  espera: number;
}

export interface Estado {
  versao: number;
  energia: number;
  /** Energia gerada na run atual (define o planeta). */
  energiaRun: number;
  energiaVida: number;
  itens: Record<ItemId, number>;
  itensVistos: ItemId[];
  upgrades: string[];
  planeta: number;
  planetaMaxVida: number;
  materiaEscura: number;
  materiaEscuraVida: number;
  prestigio: Partial<Record<NoId, number>>;
  noHorizonte: boolean;
  horizonteVisto: boolean;
  colapsos: number;
  conquistas: string[];
  stats: Estatisticas;
  buffs: Buff[];
  proximoOvni: number;
  /** Segundos até a próxima chuva de meteoros (a partir do planeta 2). */
  proximaChuva: number;
  /** Segundos até a próxima constelação aparecer no céu. */
  proximaConstelacao: number;
  /** Segundos até a próxima aurora boreal (a partir do planeta 2). */
  proximaAurora: number;
  finalVisto: boolean;
  opcoes: Opcoes;
  agentes: Record<ItemId, ConfigAgente>;
  gerente: ConfigGerente;
  /** Tempo de jogo (s) em que fez 100% das conquistas; null se ainda não zerou. */
  zeradoEm: number | null;
  /** Usou o menu de debug nesta partida (o tempo não vale como recorde). */
  usouDebug: boolean;
  /** Última versão cujas novidades o jogador já viu ('' = nunca viu). */
  versaoVista: string;
  /** Sobrevive ao "começar do zero". */
  recordes: { zerados: number; melhorTempo: number | null };
  salvoEm: number;
}

export function itensZerados(): Record<ItemId, number> {
  return Object.fromEntries(IDS_ITENS.map((id) => [id, 0])) as Record<ItemId, number>;
}

export function criarEstadoInicial(): Estado {
  return {
    versao: VERSAO_SAVE,
    energia: 0,
    energiaRun: 0,
    energiaVida: 0,
    itens: itensZerados(),
    itensVistos: ['luva'],
    upgrades: [],
    planeta: 1,
    planetaMaxVida: 1,
    materiaEscura: 0,
    materiaEscuraVida: 0,
    prestigio: { nucleo: 1 },
    noHorizonte: false,
    horizonteVisto: false,
    colapsos: 0,
    conquistas: [],
    stats: {
      cliquesRun: 0,
      cliquesVida: 0,
      criticosRun: 0,
      criticosVida: 0,
      ovnis: 0,
      meteoros: 0,
      constelacoes: 0,
      auroras: 0,
      tempoJogado: 0,
      tempoRun: 0,
      melhorColapso: null,
      maiorClique: 0,
    },
    buffs: [],
    proximoOvni: 90,
    proximaChuva: 150,
    proximaConstelacao: 75,
    proximaAurora: 240,
    finalVisto: false,
    opcoes: {
      volume: 0.6,
      musica: 0.35,
      notacao: 'curta',
      reduzirAnimacoes: false,
      debug: false,
    },
    agentes: Object.fromEntries(IDS_ITENS.map((id) => [id, { ativo: true, meta: 0, gasto: 0.5 }])) as Record<ItemId, ConfigAgente>,
    gerente: { ativo: true, gasto: 1, espera: 0 },
    zeradoEm: null,
    usouDebug: false,
    recordes: { zerados: 0, melhorTempo: null },
    versaoVista: '',
    salvoEm: Date.now(),
  };
}

export function nivel(estado: Estado, no: NoId): number {
  return estado.prestigio[no] ?? 0;
}
