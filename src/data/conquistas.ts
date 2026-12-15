import type { ConquistaDef } from '../core/tipos';
import { ITENS } from './itens';
import { PLANETAS } from './planetas';

const porItem: ConquistaDef[] = ITENS.flatMap((item) =>
  [1, 50, 100, 150].map((qtd) => ({
    id: `item_${item.id}_${qtd}`,
    nome: qtd === 1 ? `Primeiro: ${item.nome}` : `${item.nome} ×${qtd}`,
    descricao: `Tenha ${qtd} ${item.nome}${qtd > 1 ? ' ao mesmo tempo' : ''}.`,
    icone: item.icone,
    condicao: { tipo: 'QTD_ITEM' as const, item: item.id, qtd },
  })),
);

const cliques: ConquistaDef[] = [
  [100, 'Dedo Curioso'],
  [1_000, 'Clicador Dedicado'],
  [10_000, 'Tendinite Cósmica'],
  [100_000, 'Mão Biônica'],
].map(([qtd, nome]) => ({
  id: `cliques_${qtd}`,
  nome: nome as string,
  descricao: `Clique ${Number(qtd).toLocaleString('pt-BR')} vezes no total.`,
  icone: 'click',
  condicao: { tipo: 'CLIQUES_VIDA', qtd: qtd as number },
}));

const planetas: ConquistaDef[] = PLANETAS.slice(1).map((p) => ({
  id: `planeta_${p.indice}`,
  nome: `Chegada em ${p.nome}`,
  descricao: `Alcance o planeta ${p.indice}: ${p.nome}.`,
  icone: 'ringed-planet',
  condicao: { tipo: 'PLANETA', planeta: p.indice },
}));

const outras: ConquistaDef[] = [
  { id: 'colapso_1', nome: 'Além do Horizonte', descricao: 'Faça seu primeiro Colapso.', icone: 'eclipse', condicao: { tipo: 'COLAPSOS', qtd: 1 } },
  { id: 'colapso_5', nome: 'Viajante do Vazio', descricao: 'Faça 5 Colapsos.', icone: 'eclipse', condicao: { tipo: 'COLAPSOS', qtd: 5 } },
  { id: 'colapso_20', nome: 'Senhor das Singularidades', descricao: 'Faça 20 Colapsos.', icone: 'eclipse', condicao: { tipo: 'COLAPSOS', qtd: 20 } },
  { id: 'colapso_rapido', nome: 'Pressa Gravitacional', descricao: 'Colapse menos de 15 minutos depois de renascer.', icone: 'stopwatch', condicao: { tipo: 'COLAPSO_RAPIDO', segundos: 900 } },
  { id: 'ovni_1', nome: 'Contato Imediato', descricao: 'Capture um OVNI.', icone: 'ufo', condicao: { tipo: 'OVNIS', qtd: 1 } },
  { id: 'ovni_10', nome: 'Caçador de OVNIs', descricao: 'Capture 10 OVNIs.', icone: 'ufo', condicao: { tipo: 'OVNIS', qtd: 10 } },
  { id: 'ovni_50', nome: 'Embaixador Alienígena', descricao: 'Capture 50 OVNIs.', icone: 'alien-stare', condicao: { tipo: 'OVNIS', qtd: 50 } },
  { id: 'ovni_250', nome: 'Amigo dos Aliens', descricao: 'Capture 250 OVNIs.', icone: 'ufo', condicao: { tipo: 'OVNIS', qtd: 250 } },
  { id: 'todos_upgrades', nome: 'Tecnologia Total', descricao: 'Tenha todos os 62 upgrades ao mesmo tempo.', icone: 'laurel-crown', condicao: { tipo: 'TODOS_UPGRADES' } },
  { id: 'arvore_completa', nome: 'Mestre do Horizonte', descricao: 'Leve todos os nós da árvore do Horizonte ao nível máximo.', icone: 'eclipse', condicao: { tipo: 'ARVORE_COMPLETA' } },
  { id: 'crit_100', nome: 'Golpe de Sorte', descricao: 'Faça 100 cliques críticos.', icone: 'bullseye', condicao: { tipo: 'CRITICOS_VIDA', qtd: 100 } },
  { id: 'crit_1000', nome: 'Precisão Estelar', descricao: 'Faça 1.000 cliques críticos.', icone: 'star-swirl', condicao: { tipo: 'CRITICOS_VIDA', qtd: 1000 } },
  { id: 'energia_1e6', nome: 'Milionário Energético', descricao: 'Gere 1 milhão de energia no total.', icone: 'power-lightning', condicao: { tipo: 'ENERGIA_VIDA', qtd: 1e6 } },
  { id: 'energia_1e9', nome: 'Bilionário Estelar', descricao: 'Gere 1 bilhão de energia no total.', icone: 'power-lightning', condicao: { tipo: 'ENERGIA_VIDA', qtd: 1e9 } },
  { id: 'energia_1e12', nome: 'Trilhões de Watts', descricao: 'Gere 1 trilhão de energia no total.', icone: 'power-lightning', condicao: { tipo: 'ENERGIA_VIDA', qtd: 1e12 } },
  { id: 'energia_1e15', nome: 'Potência Galáctica', descricao: 'Gere 1 quatrilhão de energia no total.', icone: 'power-lightning', condicao: { tipo: 'ENERGIA_VIDA', qtd: 1e15 } },
];

export const CONQUISTAS: ConquistaDef[] = [...porItem, ...cliques, ...planetas, ...outras];
