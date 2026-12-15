import type { ItemId, UpgradeDef } from '../core/tipos';
import { ITEM_POR_ID } from './itens';

/** Nomes dos 4 upgrades de cada item (T1 a T4). */
const NOMES_ITEM: Record<ItemId, [string, string, string, string]> = {
  luva: ['Dedos de Titânio', 'Ímãs de Neodímio', 'Servo-motores', 'Luva Quântica'],
  drone: ['Hélices Leves', 'Baterias de Lítio', 'Enxame Coordenado', 'IA de Navegação'],
  martelo: ['Cabo Isolado', 'Núcleo Superaquecido', 'Impacto Ressonante', 'Fusão Instantânea'],
  satelite: ['Painéis Dobráveis', 'Antena Parabólica', 'Rede em Constelação', 'Órbita Geoestacionária'],
  perfuratriz: ['Brocas de Diamante', 'Ondas de Choque', 'Sonar Profundo', 'Ruptura Tectônica'],
  foguete: ['Ponteira de Carbono', 'Tanques Criogênicos', 'Motor de Íons', 'Estágio Reutilizável'],
  canhao: ['Lentes Focais', 'Capacitores Gigantes', 'Mira Assistida', 'Disparo Duplo'],
  estacao: ['Módulo Habitacional', 'Gravidade Artificial', 'Docas Automáticas', 'Anel Rotativo'],
  lanca: ['Núcleo de Nêutrons', 'Campo Concentrado', 'Pulso Gravitacional', 'Colapso Dirigido'],
  dyson: ['Espelhos Coletores', 'Enxame de Dyson', 'Casca Completa', 'Estrela Domada'],
};

const TIERS = [
  { qtd: 1, valor: 1.1, custoMult: 10, texto: '10% mais eficientes' },
  { qtd: 10, valor: 1.25, custoMult: 50, texto: '25% mais eficientes' },
  { qtd: 25, valor: 2, custoMult: 500, texto: 'produzem o dobro' },
  { qtd: 50, valor: 2, custoMult: 5000, texto: 'produzem o dobro' },
];

const PLURAL: Record<ItemId, string> = {
  luva: 'Luvas',
  drone: 'Drones',
  martelo: 'Martelos',
  satelite: 'Satélites',
  perfuratriz: 'Perfuratrizes',
  foguete: 'Foguetes',
  canhao: 'Canhões',
  estacao: 'Estações',
  lanca: 'Lanças',
  dyson: 'Esferas de Dyson',
};

const upgradesDeItem: UpgradeDef[] = (Object.keys(NOMES_ITEM) as ItemId[]).flatMap((item) =>
  NOMES_ITEM[item].map((nome, i): UpgradeDef => {
    const t = TIERS[i];
    return {
      id: `${item}_t${i + 1}`,
      nome,
      descricao: `${PLURAL[item]} ${t.texto}.`,
      icone: ITEM_POR_ID[item].icone,
      categoria: 'item',
      tier: i + 1,
      custo: ITEM_POR_ID[item].custoBase * t.custoMult,
      efeito: { tipo: 'MULT_ITEM', item, valor: t.valor },
      desbloqueio: { tipo: 'QTD_ITEM', item, qtd: t.qtd },
    };
  }),
);

const upgradesDeClique: UpgradeDef[] = [
  {
    id: 'toque_firme',
    nome: 'Toque Firme',
    descricao: 'Cliques valem o dobro.',
    icone: 'click',
    categoria: 'clique',
    custo: 500,
    efeito: { tipo: 'MULT_CLIQUE', valor: 2 },
    desbloqueio: { tipo: 'CLIQUES', qtd: 100 },
  },
  {
    id: 'eco_gravitacional',
    nome: 'Eco Gravitacional',
    descricao: 'Cada clique também ganha 1% da sua energia por segundo.',
    icone: 'sound-waves',
    categoria: 'clique',
    custo: 20_000,
    efeito: { tipo: 'CLIQUE_PCT_EPS', valor: 0.01 },
    desbloqueio: { tipo: 'CLIQUES', qtd: 500 },
  },
  {
    id: 'ressonancia',
    nome: 'Ressonância Planetária',
    descricao: 'Cada clique ganha mais 2% da sua energia por segundo.',
    icone: 'vibrating-ball',
    categoria: 'clique',
    custo: 2_000_000,
    efeito: { tipo: 'CLIQUE_PCT_EPS', valor: 0.02 },
    desbloqueio: { tipo: 'CLIQUES', qtd: 2_000 },
  },
  {
    id: 'toque_critico',
    nome: 'Toque Crítico',
    descricao: '5% de chance de um clique crítico, que vale 10×.',
    icone: 'bullseye',
    categoria: 'clique',
    custo: 50_000_000,
    efeito: { tipo: 'CHANCE_CRIT', valor: 0.05 },
    desbloqueio: { tipo: 'PLANETA', planeta: 4 },
  },
  {
    id: 'critico_supernova',
    nome: 'Crítico Supernova',
    descricao: 'Críticos valem 25× em vez de 10×.',
    icone: 'star-swirl',
    categoria: 'clique',
    custo: 5_000_000_000,
    efeito: { tipo: 'MULT_CRIT', valor: 25 },
    desbloqueio: { tipo: 'CRITICOS', qtd: 1_000 },
  },
  {
    id: 'ritmo_frenetico',
    nome: 'Ritmo Frenético',
    descricao: 'Combo: clicar rápido aumenta o valor do clique até 2×.',
    icone: 'flame',
    categoria: 'clique',
    custo: 500_000,
    efeito: { tipo: 'COMBO_MAX', valor: 2 },
    desbloqueio: { tipo: 'CLIQUES', qtd: 5_000 },
  },
  {
    id: 'combo_infinito',
    nome: 'Combo Infinito',
    descricao: 'O combo vai até 3× e cai mais devagar.',
    icone: 'infinity',
    categoria: 'clique',
    custo: 500_000_000,
    efeito: { tipo: 'COMBO_LENTO', valor: 3 },
    desbloqueio: {
      tipo: 'TODOS',
      condicoes: [
        { tipo: 'CLIQUES', qtd: 20_000 },
        { tipo: 'PLANETA', planeta: 3 },
      ],
    },
  },
  {
    id: 'dedo_neutron',
    nome: 'Dedo de Nêutron',
    descricao: 'Cliques valem 5×.',
    icone: 'atom',
    categoria: 'clique',
    custo: 50_000_000_000,
    efeito: { tipo: 'MULT_CLIQUE', valor: 5 },
    desbloqueio: { tipo: 'CLIQUES', qtd: 50_000 },
  },
];

const upgradesGlobais: UpgradeDef[] = [
  {
    id: 'logistica',
    nome: 'Logística Interplanetária',
    descricao: 'Toda a produção +10%.',
    icone: 'cardboard-box',
    categoria: 'global',
    custo: 20_000,
    efeito: { tipo: 'MULT_GLOBAL', valor: 1.1 },
    desbloqueio: { tipo: 'PLANETA', planeta: 2 },
  },
  {
    id: 'rede_comunicacao',
    nome: 'Rede de Comunicação',
    descricao: 'Toda a produção +15%.',
    icone: 'radar-sweep',
    categoria: 'global',
    custo: 1_000_000,
    efeito: { tipo: 'MULT_GLOBAL', valor: 1.15 },
    desbloqueio: { tipo: 'TOTAL_ITENS', qtd: 100 },
  },
  {
    id: 'reatores_fusao',
    nome: 'Reatores de Fusão',
    descricao: 'Toda a produção +25%.',
    icone: 'nuclear-plant',
    categoria: 'global',
    custo: 2_000_000,
    efeito: { tipo: 'MULT_GLOBAL', valor: 1.25 },
    desbloqueio: { tipo: 'PLANETA', planeta: 3 },
  },
  {
    id: 'computacao_quantica',
    nome: 'Computação Quântica',
    descricao: 'Toda a produção ×1.5.',
    icone: 'processor',
    categoria: 'global',
    custo: 100_000_000,
    efeito: { tipo: 'MULT_GLOBAL', valor: 1.5 },
    desbloqueio: { tipo: 'PLANETA', planeta: 4 },
  },
  {
    id: 'motor_dobra',
    nome: 'Motor de Dobra',
    descricao: 'Toda a produção ×2.',
    icone: 'galaxy',
    categoria: 'global',
    custo: 500_000_000_000,
    efeito: { tipo: 'MULT_GLOBAL', valor: 2 },
    desbloqueio: { tipo: 'PLANETA', planeta: 6 },
  },
  {
    id: 'consciencia_coletiva',
    nome: 'Consciência Coletiva',
    descricao: 'Toda a produção ×3.',
    icone: 'brain',
    categoria: 'global',
    custo: 500_000_000_000_000,
    efeito: { tipo: 'MULT_GLOBAL', valor: 3 },
    desbloqueio: { tipo: 'PLANETA', planeta: 8 },
  },
];

const upgradesSinergia: UpgradeDef[] = [
  {
    id: 'rele_orbital',
    nome: 'Relé Orbital',
    descricao: 'Cada Satélite dá +1% aos Drones.',
    icone: 'linked-rings',
    categoria: 'sinergia',
    custo: 120_000,
    efeito: { tipo: 'SINERGIA', origem: 'satelite', alvo: 'drone', porUnidade: 0.01 },
    desbloqueio: {
      tipo: 'TODOS',
      condicoes: [
        { tipo: 'PLANETA', planeta: 2 },
        { tipo: 'QTD_ITEM', item: 'satelite', qtd: 5 },
      ],
    },
  },
  {
    id: 'plataforma_lancamento',
    nome: 'Plataforma de Lançamento',
    descricao: 'Cada Perfuratriz dá +1% aos Foguetes.',
    icone: 'linked-rings',
    categoria: 'sinergia',
    custo: 15_000_000,
    efeito: { tipo: 'SINERGIA', origem: 'perfuratriz', alvo: 'foguete', porUnidade: 0.01 },
    desbloqueio: {
      tipo: 'TODOS',
      condicoes: [
        { tipo: 'PLANETA', planeta: 2 },
        { tipo: 'QTD_ITEM', item: 'foguete', qtd: 5 },
      ],
    },
  },
  {
    id: 'porto_espacial',
    nome: 'Porto Espacial',
    descricao: 'Cada Foguete dá +0.5% às Estações.',
    icone: 'linked-rings',
    categoria: 'sinergia',
    custo: 1_600_000_000,
    efeito: { tipo: 'SINERGIA', origem: 'foguete', alvo: 'estacao', porUnidade: 0.005 },
    desbloqueio: {
      tipo: 'TODOS',
      condicoes: [
        { tipo: 'PLANETA', planeta: 2 },
        { tipo: 'QTD_ITEM', item: 'estacao', qtd: 5 },
      ],
    },
  },
  {
    id: 'fundacao_estelar',
    nome: 'Fundação Estelar',
    descricao: 'Cada Estação dá +0.5% às Esferas de Dyson.',
    icone: 'linked-rings',
    categoria: 'sinergia',
    custo: 200_000_000_000,
    efeito: { tipo: 'SINERGIA', origem: 'estacao', alvo: 'dyson', porUnidade: 0.005 },
    desbloqueio: {
      tipo: 'TODOS',
      condicoes: [
        { tipo: 'PLANETA', planeta: 2 },
        { tipo: 'QTD_ITEM', item: 'dyson', qtd: 5 },
      ],
    },
  },
  {
    id: 'mao_de_gaia',
    nome: 'Mão de Gaia',
    descricao: 'Cada item passivo dá +0.1% ao clique.',
    icone: 'vine-leaf',
    categoria: 'sinergia',
    custo: 5_000_000,
    efeito: { tipo: 'CLIQUE_POR_PASSIVO', valor: 0.001 },
    desbloqueio: {
      tipo: 'TODOS',
      condicoes: [
        { tipo: 'PLANETA', planeta: 2 },
        { tipo: 'TOTAL_ITENS', qtd: 150 },
      ],
    },
  },
];

const upgradesOvni: UpgradeDef[] = [
  {
    id: 'radar',
    nome: 'Radar',
    descricao: 'OVNIs aparecem 20% mais.',
    icone: 'radar-dish',
    categoria: 'ovni',
    custo: 3_000_000,
    efeito: { tipo: 'FREQ_OVNI', valor: 1.2 },
    desbloqueio: { tipo: 'PLANETA', planeta: 3 },
  },
  {
    id: 'tecnologia_alienigena',
    nome: 'Tecnologia Alienígena',
    descricao: 'Bônus do OVNI duram 50% mais.',
    icone: 'alien-stare',
    categoria: 'ovni',
    custo: 30_000_000,
    efeito: { tipo: 'DURACAO_OVNI', valor: 1.5 },
    desbloqueio: { tipo: 'PLANETA', planeta: 3 },
  },
  {
    id: 'frota_alienigena',
    nome: 'Frota Alienígena',
    descricao: '10% de chance de vir uma frota de OVNIs pequenos.',
    icone: 'ufo',
    categoria: 'ovni',
    custo: 300_000_000,
    efeito: { tipo: 'FROTA_OVNI', valor: 0.1 },
    desbloqueio: { tipo: 'PLANETA', planeta: 3 },
  },
];

export const UPGRADES: UpgradeDef[] = [
  ...upgradesDeItem,
  ...upgradesDeClique,
  ...upgradesGlobais,
  ...upgradesSinergia,
  ...upgradesOvni,
];

export const UPGRADE_POR_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
