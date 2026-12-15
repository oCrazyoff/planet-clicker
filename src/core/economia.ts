/**
 * Todas as fórmulas do jogo. Funções puras: recebem o estado, não mexem nele.
 */
import type { Estado } from './estado';
import { nivel } from './estado';
import type { Desbloqueio, Efeito, ItemDef, ItemId, NoId, PlanetaDef, UpgradeDef } from './tipos';
import { ITENS, ITEM_POR_ID, TAXA_CUSTO } from '../data/itens';
import { UPGRADES, UPGRADE_POR_ID } from '../data/upgrades';
import { PLANETAS, ULTIMO_PLANETA } from '../data/planetas';
import { NO_POR_ID } from '../data/prestigio';

export interface Calculo {
  multItem: Record<ItemId, number>;
  multGlobal: number;
  multPlaneta: number;
  multPrestigio: number;
  multConquistas: number;
  /** Ganho de 1 unidade de cada item, já com todos os multiplicadores. */
  ganhoUnidade: Record<ItemId, number>;
  /** Energia por segundo, sem buffs temporários. */
  eps: number;
  /** Valor do clique sem combo, crítico ou buffs. */
  clique: number;
  pctEps: number;
  chanceCrit: number;
  multCrit: number;
  comboMax: number;
  comboLento: boolean;
  freqOvni: number;
  duracaoOvni: number;
  chanceFrota: number;
  desconto: number;
}

/**
 * Bônus da Matéria Escura guardada (não gasta). Cresce com a raiz quadrada para não virar bola de neve:
 * 100 ME = ×2, 10 K = ×11, 1 M = ×101 (com Poder Residual, o dobro do bônus).
 */
export function multMateriaGuardada(estado: Estado): number {
  const k = nivel(estado, 'residual') > 0 ? 0.2 : 0.1;
  return 1 + k * Math.sqrt(estado.materiaEscura);
}

export function multPlaneta(planeta: number, gravidade: number): number {
  const bonus = 0.25 * (1 + 0.25 * gravidade);
  return Math.pow(1 + bonus, planeta - 1);
}

export function calcular(estado: Estado): Calculo {
  const multItem = Object.fromEntries(ITENS.map((i) => [i.id, 1])) as Record<ItemId, number>;
  let multClique = 1;
  let multGlobal = 1;
  let pctEps = 0;
  let chanceCrit = 0;
  let multCrit = 10;
  let comboMax = 1;
  let comboLento = false;
  let freqOvni = 1;
  let duracaoOvni = 1;
  let chanceFrota = 0;
  let cliquePorPassivo = 0;

  const efeitos: Efeito[] = [];
  for (const id of estado.upgrades) {
    const u = UPGRADE_POR_ID[id];
    if (u) efeitos.push(u.efeito);
  }
  for (const p of PLANETAS) if (p.indice <= estado.planeta) efeitos.push(...p.efeitos);

  for (const e of efeitos) {
    switch (e.tipo) {
      case 'MULT_ITEM':
        multItem[e.item] *= e.valor;
        break;
      case 'SINERGIA':
        multItem[e.alvo] *= 1 + e.porUnidade * estado.itens[e.origem];
        break;
      case 'MULT_CLIQUE':
        multClique *= e.valor;
        break;
      case 'MULT_GLOBAL':
        multGlobal *= e.valor;
        break;
      case 'CLIQUE_PCT_EPS':
        pctEps += e.valor;
        break;
      case 'CHANCE_CRIT':
        chanceCrit += e.valor;
        break;
      case 'MULT_CRIT':
        multCrit = Math.max(multCrit, e.valor);
        break;
      case 'COMBO_MAX':
        comboMax = Math.max(comboMax, e.valor);
        break;
      case 'COMBO_LENTO':
        comboMax = Math.max(comboMax, e.valor);
        comboLento = true;
        break;
      case 'FREQ_OVNI':
        freqOvni *= e.valor;
        break;
      case 'DURACAO_OVNI':
        duracaoOvni *= e.valor;
        break;
      case 'FROTA_OVNI':
        chanceFrota += e.valor;
        break;
      case 'CLIQUE_POR_PASSIVO':
        cliquePorPassivo += e.valor;
        break;
    }
  }

  // Prestígio
  chanceCrit += 0.02 * nivel(estado, 'instinto');
  multClique *= Math.pow(2, nivel(estado, 'memoria'));
  freqOvni *= 1 + 0.15 * nivel(estado, 'sinal');

  const mPlaneta = multPlaneta(estado.planeta, nivel(estado, 'gravidade'));
  const mPrestigio = (1 + 0.1 * nivel(estado, 'heranca')) * multMateriaGuardada(estado);
  const porConquista = nivel(estado, 'colecionador') > 0 ? 0.02 : 0.01;
  const mConquistas = 1 + porConquista * estado.conquistas.length;
  const total = multGlobal * mPlaneta * mPrestigio * mConquistas;

  const ganhoUnidade = {} as Record<ItemId, number>;
  let eps = 0;
  let cliqueItens = 1;
  let passivos = 0;
  for (const item of ITENS) {
    const qtd = estado.itens[item.id];
    if (item.tipo === 'passivo') {
      ganhoUnidade[item.id] = item.ganhoBase * multItem[item.id] * total;
      eps += ganhoUnidade[item.id] * qtd;
      passivos += qtd;
    } else {
      const porUnidade = item.ganhoBase * multItem[item.id];
      cliqueItens += porUnidade * qtd;
      ganhoUnidade[item.id] = 0; // preenchido abaixo
    }
  }
  const multCliqueFinal = multClique * (1 + cliquePorPassivo * passivos) * total;
  for (const item of ITENS) {
    if (item.tipo === 'clique') ganhoUnidade[item.id] = item.ganhoBase * multItem[item.id] * multCliqueFinal;
  }
  const clique = cliqueItens * multCliqueFinal + eps * pctEps;

  return {
    multItem,
    multGlobal,
    multPlaneta: mPlaneta,
    multPrestigio: mPrestigio,
    multConquistas: mConquistas,
    ganhoUnidade,
    eps,
    clique,
    pctEps,
    chanceCrit: Math.min(chanceCrit, 0.5),
    multCrit,
    comboMax,
    comboLento,
    freqOvni,
    duracaoOvni,
    chanceFrota,
    desconto: 1 - 0.05 * nivel(estado, 'engenharia'),
  };
}

// ---------- Custos ----------

export function taxaItem(item: ItemDef): number {
  return TAXA_CUSTO[item.tipo];
}

/** Custo de comprar `qtd` unidades tendo `possui`. */
export function custoItem(item: ItemDef, possui: number, qtd: number, desconto: number): number {
  const r = taxaItem(item);
  const primeiro = item.custoBase * Math.pow(r, possui);
  const bruto = qtd === 1 ? primeiro : (primeiro * (Math.pow(r, qtd) - 1)) / (r - 1);
  // arredonda para cima (com folga para erro de ponto flutuante)
  return Math.ceil(bruto * desconto * (1 - 1e-12));
}

/** Quantas unidades dá para comprar com `energia`. */
export function maxCompravel(item: ItemDef, possui: number, energia: number, desconto: number): number {
  const r = taxaItem(item);
  const primeiro = item.custoBase * Math.pow(r, possui) * desconto;
  if (energia < primeiro) return 0;
  return Math.floor(Math.log(1 + (energia * (r - 1)) / primeiro) / Math.log(r));
}

// ---------- Desbloqueios ----------

export function totalItens(estado: Estado): number {
  let t = 0;
  for (const id in estado.itens) t += estado.itens[id as ItemId];
  return t;
}

export function condicaoOk(estado: Estado, d: Desbloqueio): boolean {
  switch (d.tipo) {
    case 'QTD_ITEM':
      return estado.itens[d.item] >= d.qtd;
    case 'CLIQUES':
      return estado.stats.cliquesRun >= d.qtd;
    case 'CRITICOS':
      return estado.stats.criticosRun >= d.qtd;
    case 'PLANETA':
      return estado.planeta >= d.planeta;
    case 'TOTAL_ITENS':
      return totalItens(estado) >= d.qtd;
    case 'TODOS':
      return d.condicoes.every((c) => condicaoOk(estado, c));
  }
}

export function upgradesDisponiveis(estado: Estado): UpgradeDef[] {
  const comprados = new Set(estado.upgrades);
  return UPGRADES.filter((u) => !comprados.has(u.id) && condicaoOk(estado, u.desbloqueio)).sort(
    (a, b) => a.custo - b.custo,
  );
}

/** Texto da condição, para mostrar o que falta. */
export function textoCondicao(d: Desbloqueio): string {
  switch (d.tipo) {
    case 'QTD_ITEM':
      return `${d.qtd} ${ITEM_POR_ID[d.item].nome}`;
    case 'CLIQUES':
      return `${d.qtd} cliques nesta run`;
    case 'CRITICOS':
      return `${d.qtd} críticos nesta run`;
    case 'PLANETA':
      return `planeta ${d.planeta}`;
    case 'TOTAL_ITENS':
      return `${d.qtd} itens no total`;
    case 'TODOS':
      return d.condicoes.map(textoCondicao).join(' e ');
  }
}

// ---------- Planetas e prestígio ----------

export function planetaLiberadoAte(estado: Estado): number {
  return nivel(estado, 'horizonte') > 0 ? ULTIMO_PLANETA : ULTIMO_PLANETA - 1;
}

/** Planeta mais longe que a energia da run atual já descobriu. */
export function planetaPorEnergia(estado: Estado): number {
  let p = 1;
  const limite = planetaLiberadoAte(estado);
  for (const planeta of PLANETAS) {
    if (planeta.indice <= limite && estado.energiaRun >= planeta.energiaNecessaria) p = planeta.indice;
  }
  return p;
}

/** Fração do preço do planeta em relação à energia necessária para descobri-lo. */
export const PRECO_PLANETA = 0.6;

export function custoPlaneta(p: PlanetaDef): number {
  return p.energiaNecessaria * PRECO_PLANETA;
}

export type SituacaoProximo = 'nenhum' | 'bloqueado-horizonte' | 'longe' | 'disponivel';

/** O próximo planeta: precisa ser descoberto (energia gerada na run) e depois comprado. */
export function proximoPlaneta(estado: Estado): { def: PlanetaDef | null; situacao: SituacaoProximo; custo: number } {
  if (estado.planeta >= ULTIMO_PLANETA) return { def: null, situacao: 'nenhum', custo: 0 };
  const def = PLANETAS[estado.planeta];
  const custo = custoPlaneta(def);
  if (def.indice > planetaLiberadoAte(estado)) return { def, situacao: 'bloqueado-horizonte', custo };
  if (estado.energiaRun < def.energiaNecessaria) return { def, situacao: 'longe', custo };
  return { def, situacao: 'disponivel', custo };
}

/** Progresso (0 a 1) até descobrir o próximo planeta. */
export function progressoPlaneta(estado: Estado): number {
  if (estado.planeta >= planetaLiberadoAte(estado)) return 1;
  const atual = PLANETAS[estado.planeta - 1].energiaNecessaria;
  const prox = PLANETAS[estado.planeta].energiaNecessaria;
  // escala logarítmica: a barra anda de forma mais uniforme
  const a = Math.log10(Math.max(1, atual));
  const b = Math.log10(prox);
  const v = Math.log10(Math.max(1, estado.energiaRun));
  return Math.max(0, Math.min(1, (v - a) / (b - a)));
}

export const ENERGIA_COLAPSO = 1e9;

export function ganhoColapso(energiaRun: number): number {
  if (energiaRun < ENERGIA_COLAPSO) return 0;
  // raiz cúbica: dobrar o ganho pede 8× mais energia na run
  return Math.floor(10 * Math.cbrt(energiaRun / ENERGIA_COLAPSO));
}

export function colapsoLiberado(estado: Estado): boolean {
  return estado.planetaMaxVida >= 5;
}

export function custoNo(estado: Estado, id: NoId): number {
  return NO_POR_ID[id].custo(nivel(estado, id));
}

export type StatusNo = 'comprado' | 'disponivel' | 'caro' | 'bloqueado' | 'max';

export function statusNo(estado: Estado, id: NoId): StatusNo {
  const no = NO_POR_ID[id];
  const lv = nivel(estado, id);
  if (lv >= no.niveisMax) return lv > 0 && no.niveisMax > 1 ? 'max' : 'comprado';
  if (no.requer && nivel(estado, no.requer) === 0) return 'bloqueado';
  if (no.planetaMin && estado.planetaMaxVida < no.planetaMin) return 'bloqueado';
  return estado.materiaEscura >= custoNo(estado, id) ? 'disponivel' : 'caro';
}

// ---------- Offline ----------

export function regrasOffline(estado: Estado): { pct: number; limiteHoras: number } {
  const pct = [0.1, 0.2, 0.3, 0.4, 0.5][nivel(estado, 'offline')];
  const limiteHoras = [2, 4, 8, 24][nivel(estado, 'tempoOffline')];
  return { pct, limiteHoras };
}

export function intervaloAutoclicker(estado: Estado): number {
  const cps = [0, 1, 3, 5, 10][nivel(estado, 'autoclicker')];
  return cps > 0 ? 1 / cps : 0;
}
