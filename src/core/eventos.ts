import type { ItemId } from './tipos';
import type { EfeitoAurora } from '../data/aurora';

export interface ResultadoClique {
  valor: number;
  critico: boolean;
  auto: boolean;
  combo: number;
}

export type RecompensaOvni =
  | { tipo: 'energia'; valor: number }
  | { tipo: 'producao'; mult: number; duracao: number }
  | { tipo: 'clique'; mult: number; duracao: number };

export interface MapaEventos {
  clique: ResultadoClique;
  /** auto: comprado por um agente/gerente (sem som). */
  compraItem: { item: ItemId; qtd: number; total: number; auto?: boolean };
  compraUpgrade: { id: string; auto?: boolean };
  planeta: { indice: number; anterior: number };
  planetaDescoberto: { indice: number };
  conquista: { id: string };
  ovni: { frota: boolean };
  ovniCapturado: { recompensa: RecompensaOvni; pequeno: boolean };
  /** Uma constelação aparece no céu. */
  constelacao: Record<string, never>;
  /** O jogador ligou todas as estrelas da constelação. */
  constelacaoCompleta: { recompensa: RecompensaOvni; nome: string };
  /** Começa uma chuva de meteoros com `qtd` meteoros. */
  chuva: { qtd: number };
  /** Um meteoro não defendido bateu no planeta. */
  meteoroAtingiu: { perda: number };
  /** Fim da chuva; `bonus` > 0 se o jogador defendeu todos. */
  chuvaFim: { total: number; atingidos: number; bonus: number; cancelada: boolean };
  /** A aurora boreal apareceu: o jogador escolhe absorver ou ignorar. */
  aurora: Record<string, never>;
  /** A aurora foi absorvida: a cor mostra se o efeito é bom ou ruim. */
  auroraResultado: { efeito: EfeitoAurora; bom: boolean; duracao: number };
  /** Um pulso da sobrecarga levou energia. */
  auroraPulso: { perda: number };
  /** A aurora sumiu (ignorada, cancelada ou o efeito acabou). */
  auroraFim: { ignorada: boolean };
  colapso: { ganho: number };
  renascer: Record<string, never>;
  compraNo: { id: string };
  final: Record<string, never>;
  /** 100% das conquistas: o jogo foi zerado. */
  zerou: Record<string, never>;
  carregado: Record<string, never>;
}

type Ouvinte<T> = (dados: T) => void;

export class Eventos {
  private ouvintes = new Map<keyof MapaEventos, Set<Ouvinte<never>>>();

  on<K extends keyof MapaEventos>(evento: K, fn: Ouvinte<MapaEventos[K]>): () => void {
    let set = this.ouvintes.get(evento);
    if (!set) {
      set = new Set();
      this.ouvintes.set(evento, set);
    }
    set.add(fn as Ouvinte<never>);
    return () => set.delete(fn as Ouvinte<never>);
  }

  emit<K extends keyof MapaEventos>(evento: K, dados: MapaEventos[K]): void {
    const set = this.ouvintes.get(evento);
    if (!set) return;
    for (const fn of set) (fn as Ouvinte<MapaEventos[K]>)(dados);
  }
}
