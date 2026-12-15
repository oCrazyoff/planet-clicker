/**
 * Simula um jogador e mostra em quanto tempo ele chega a cada planeta.
 * Rodar: npm run sim [cliquesPorSegundo] [horas] [colapsos]
 *
 * Estratégia: compra sempre o que dá mais produção por energia gasta
 * (considera itens e upgrades). Clica numa velocidade fixa.
 */
import { Jogo } from '../src/core/jogo';
import { calcular, upgradesDisponiveis, custoItem } from '../src/core/economia';
import { ITENS } from '../src/data/itens';
import { PLANETAS } from '../src/data/planetas';
import { fmt, fmtTempo } from '../src/core/formatar';
import type { Estado } from '../src/core/estado';
import type { ItemId, NoId } from '../src/core/tipos';
import { NOS_PRESTIGIO } from '../src/data/prestigio';
import { statusNo, custoNo } from '../src/core/economia';

const CPS = Number(process.argv[2] ?? 4);
const HORAS = Number(process.argv[3] ?? 3);
const COLAPSOS = Number(process.argv[4] ?? 0);
const DT = 0.5;

function valorProducao(e: Estado): number {
  const c = calcular(e);
  return c.eps + c.clique * CPS;
}

type Opcao = { tipo: 'item'; id: ItemId; custo: number; ratio: number } | { tipo: 'up'; id: string; custo: number; ratio: number };

function melhorCompra(j: Jogo): Opcao | null {
  const e = j.estado;
  const base = valorProducao(e);
  const opcoes: Opcao[] = [];
  for (const item of ITENS) {
    const custo = custoItem(item, e.itens[item.id], 1, j.calc.desconto);
    e.itens[item.id]++;
    const ganho = valorProducao(e) - base;
    e.itens[item.id]--;
    opcoes.push({ tipo: 'item', id: item.id, custo, ratio: ganho / custo });
  }
  for (const u of upgradesDisponiveis(e)) {
    e.upgrades.push(u.id);
    const ganho = valorProducao(e) - base;
    e.upgrades.pop();
    // upgrades sem efeito direto na produção (OVNI, crit) ganham um valor simbólico
    opcoes.push({ tipo: 'up', id: u.id, custo: u.custo, ratio: Math.max(ganho, base * 0.02) / u.custo });
  }
  opcoes.sort((a, b) => b.ratio - a.ratio);
  return opcoes[0] ?? null;
}

function rodar(j: Jogo, limiteSeg: number, rotulo: string): void {
  const chegada: Record<number, number> = { [j.estado.planeta]: 0 };
  j.eventos.on('planeta', ({ indice }) => (chegada[indice] = j.estado.stats.tempoRun));
  let acumClique = 0;
  const marcos = [60, 180, 600, 900, 1800, 2700, 3600, 5400, 7200, 10800, 14400, 21600];
  const linha: string[] = [];
  for (let t = 0; t < limiteSeg; t += DT) {
    j.tick(DT);
    if (marcos.includes(t)) linha.push(fmtTempo(t) + '=' + fmt(j.estado.energiaRun));
    acumClique += CPS * DT;
    while (acumClique >= 1) {
      j.clicar();
      acumClique--;
    }
    if (j.ovniAtivo) {
      j.capturarOvni();
      j.ovniTerminou();
    }
    j.viajar();
    for (let i = 0; i < 20; i++) {
      const prox = j.proximoPlaneta();
      if (prox.situacao === 'disponivel' && j.estado.energia < prox.custo) break; // junta para viajar
      const m = melhorCompra(j);
      if (!m || m.custo > j.estado.energia) break;
      if (m.tipo === 'item') j.comprarItem(m.id, 1);
      else j.comprarUpgrade(m.id);
    }
    if (j.estado.planeta >= 5 && COLAPSOS > 0 && j.ganhoColapso() >= 10 * Math.pow(3, j.estado.colapsos)) break;
  }
  const e = j.estado;
  console.log(`\n=== ${rotulo} (${CPS} cliques/s) ===`);
  for (const p of PLANETAS) {
    if (chegada[p.indice] !== undefined) console.log(`  ${String(p.indice).padStart(2)} ${p.nome.padEnd(17)} ${fmtTempo(chegada[p.indice])}`);
  }
  console.log('  curva: ' + linha.join(' | '));
  console.log(`  tempo: ${fmtTempo(e.stats.tempoRun)} | energia run: ${fmt(e.energiaRun)} | EPS: ${fmt(j.calc.eps)} | clique: ${fmt(j.calc.clique)}`);
  console.log(`  itens: ${ITENS.map((i) => `${i.icone}${e.itens[i.id]}`).join(' ')}`);
  console.log(`  upgrades: ${e.upgrades.length}/62 | Matéria Escura se colapsar: ${j.ganhoColapso()}`);
}

const j = new Jogo();
rodar(j, HORAS * 3600, 'Run 1');
for (let c = 0; c < COLAPSOS; c++) {
  if (!j.podeColapsar()) break;
  const ganho = j.colapsar();
  // gasta a Matéria Escura no nó disponível mais barato, repetidamente
  for (;;) {
    const disp = NOS_PRESTIGIO.filter((n) => statusNo(j.estado, n.id as NoId) === 'disponivel').sort(
      (a, b) => custoNo(j.estado, a.id) - custoNo(j.estado, b.id),
    );
    if (!disp.length) break;
    j.comprarNo(disp[0].id);
  }
  console.log(`\n>>> Colapso ${c + 1}: +${ganho} ME. Nós: ${Object.entries(j.estado.prestigio).map(([k, v]) => `${k}:${v}`).join(' ')}`);
  j.renascer();
  rodar(j, HORAS * 3600, `Run ${c + 2}`);
}
