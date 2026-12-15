import type { ItemDef, ItemId } from '../core/tipos';

/** Intercalados: clique, passivo, clique, passivo... */
export const ITENS: ItemDef[] = [
  {
    id: 'luva',
    nome: 'Luva Magnética',
    tipo: 'clique',
    custoBase: 15,
    ganhoBase: 1,
    icone: 'gauntlet',
    descricao: 'Luvas flutuantes que dão petelecos no planeta junto com você.',
  },
  {
    id: 'drone',
    nome: 'Drone Coletor',
    tipo: 'passivo',
    custoBase: 100,
    ganhoBase: 1,
    icone: 'delivery-drone',
    descricao: 'Pequenos drones que descem, coletam energia e sobem de novo.',
  },
  {
    id: 'martelo',
    nome: 'Martelo de Plasma',
    tipo: 'clique',
    custoBase: 1_100,
    ganhoBase: 8,
    icone: 'thor-hammer',
    descricao: 'A cada 10 cliques, um martelo superaquecido acerta o planeta.',
  },
  {
    id: 'satelite',
    nome: 'Satélite',
    tipo: 'passivo',
    custoBase: 12_000,
    ganhoBase: 40,
    icone: 'satellite',
    descricao: 'Satélites em órbita que varrem o planeta com feixes de captura.',
  },
  {
    id: 'perfuratriz',
    nome: 'Perfuratriz Sísmica',
    tipo: 'clique',
    custoBase: 130_000,
    ganhoBase: 90,
    icone: 'drill',
    descricao: 'Brocas cravadas na crosta que vibram a cada clique.',
  },
  {
    id: 'foguete',
    nome: 'Foguete Cargueiro',
    tipo: 'passivo',
    custoBase: 1_400_000,
    ganhoBase: 1_400,
    icone: 'rocket',
    descricao: 'Foguetes que decolam carregados de energia e voltam para mais.',
  },
  {
    id: 'canhao',
    nome: 'Canhão Orbital',
    tipo: 'clique',
    custoBase: 15_000_000,
    ganhoBase: 1_100,
    icone: 'laser-turret',
    descricao: 'A cada 25 cliques, dispara um laser concentrado no planeta.',
  },
  {
    id: 'estacao',
    nome: 'Estação Orbital',
    tipo: 'passivo',
    custoBase: 160_000_000,
    ganhoBase: 50_000,
    icone: 'orbit',
    descricao: 'Uma estação gigante com naves indo e voltando sem parar.',
  },
  {
    id: 'lanca',
    nome: 'Lança Gravitacional',
    tipo: 'clique',
    custoBase: 1_800_000_000,
    ganhoBase: 14_000,
    icone: 'vortex',
    descricao: 'A cada 50 cliques, um pulso gravitacional sacode o espaço.',
  },
  {
    id: 'dyson',
    nome: 'Esfera de Dyson',
    tipo: 'passivo',
    custoBase: 20_000_000_000,
    ganhoBase: 2_000_000,
    icone: 'sun-radiations',
    descricao: 'Painéis envolvendo uma estrela distante e enviando a luz até você.',
  },
];

export const ITEM_POR_ID = Object.fromEntries(ITENS.map((i) => [i.id, i])) as Record<ItemId, ItemDef>;

export const IDS_ITENS = ITENS.map((i) => i.id);

export const TAXA_CUSTO = { clique: 1.18, passivo: 1.15 } as const;
