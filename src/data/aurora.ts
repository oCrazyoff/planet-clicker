/**
 * Aurora boreal: aparece no céu e o jogador escolhe absorver (aposta) ou ignorar.
 * Absorvida, ela fica verde (efeito bom) ou vermelha (efeito ruim).
 */
export type EfeitoAurora = 'energia' | 'clique' | 'fragmentos' | 'desconto' | 'tempestade' | 'interferencia' | 'sobrecarga';

export interface EfeitoAuroraDef {
  id: EfeitoAurora;
  nome: string;
  bom: boolean;
  icone: string;
  /** Segundos que o efeito dura. */
  duracao: number;
  /** Explicação curta para o aviso. */
  texto: string;
  /** Chance relativa dentro do grupo (bons ou ruins). */
  peso: number;
}

/** Chance de a aurora absorvida ser boa. */
export const CHANCE_AURORA_BOA = 0.7;
/** Segundos para decidir antes de a aurora sumir sozinha. */
export const TEMPO_ESCOLHA_AURORA = 15;
/** Fragmentos de luz que caem quando sai esse efeito. */
export const QTD_FRAGMENTOS = 12;
/** Intervalo (s) entre os pulsos da sobrecarga. */
export const INTERVALO_SOBRECARGA = 4;

export const EFEITOS_AURORA: EfeitoAuroraDef[] = [
  { id: 'energia', nome: 'Energia magnética', bom: true, icone: 'magnet', duracao: 60, texto: 'Produção ×2 por 60s', peso: 30 },
  { id: 'clique', nome: 'Clique carregado', bom: true, icone: 'lightning-arc', duracao: 30, texto: 'Cada toque no planeta vale ×5 por 30s', peso: 25 },
  { id: 'fragmentos', nome: 'Fragmentos de luz', bom: true, icone: 'crystal-shine', duracao: 12, texto: 'Toque nos cristais que caem do céu', peso: 25 },
  { id: 'desconto', nome: 'Desconto celeste', bom: true, icone: 'price-tag', duracao: 45, texto: 'Itens e upgrades 20% mais baratos por 45s', peso: 20 },
  { id: 'tempestade', nome: 'Tempestade solar', bom: false, icone: 'sun-radiations', duracao: 30, texto: 'Satélites e foguetes param de produzir por 30s', peso: 1 },
  { id: 'interferencia', nome: 'Interferência', bom: false, icone: 'static-waves', duracao: 30, texto: 'Os cliques valem metade por 30s', peso: 1 },
  { id: 'sobrecarga', nome: 'Sobrecarga', bom: false, icone: 'lightning-dissipation', duracao: 20, texto: 'A energia oscila e você perde um pouco a cada pulso', peso: 1 },
];

export const EFEITO_AURORA_POR_ID = Object.fromEntries(EFEITOS_AURORA.map((e) => [e.id, e])) as Record<EfeitoAurora, EfeitoAuroraDef>;

/** Sorteia o resultado da aposta. `semTempestade`: sem satélites nem foguetes, a tempestade não faria nada. */
export function sortearEfeitoAurora(sorteio: number, sorteio2: number, semTempestade = false): EfeitoAuroraDef {
  const bom = sorteio < CHANCE_AURORA_BOA;
  const grupo = EFEITOS_AURORA.filter((e) => e.bom === bom && !(semTempestade && e.id === 'tempestade'));
  const total = grupo.reduce((s, e) => s + e.peso, 0);
  let r = sorteio2 * total;
  for (const e of grupo) {
    r -= e.peso;
    if (r < 0) return e;
  }
  return grupo[grupo.length - 1];
}
