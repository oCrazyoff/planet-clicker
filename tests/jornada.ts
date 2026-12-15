/**
 * Simula a jornada inteira de um jogador "normal", do zero até 100% das conquistas.
 * Rodar: npm run jornada -- [minutosPorSessao] [sessoesPorDia] [cliquesPorSegundo] [diasMax]
 *
 * O jogador:
 * - joga N sessões por dia; entre elas o jogo fica fechado (ganho offline do jogo);
 * - clica numa média baixa (segura o planeta quando tem o Dedo Incansável);
 * - pega 80% dos OVNIs (100% com o Raio Trator);
 * - compra o que dá mais produção por energia; junta energia para viajar de planeta;
 * - colapsa quando o ganho vale pelo menos 60% de toda a Matéria Escura que já ganhou;
 * - gasta a Matéria Escura sempre no nó mais barato.
 */
import { Jogo } from '../src/core/jogo';
import { calcular, upgradesDisponiveis, custoItem, statusNo, custoNo } from '../src/core/economia';
import { ITENS } from '../src/data/itens';
import { PLANETAS } from '../src/data/planetas';
import { CONQUISTAS } from '../src/data/conquistas';
import { NOS_PRESTIGIO, CPS_SEGURAR } from '../src/data/prestigio';
import { nivel } from '../src/core/estado';
import { fmt } from '../src/core/formatar';
import type { ItemId, NoId } from '../src/core/tipos';

const MIN_SESSAO = Number(process.argv[2] ?? 30);
const SESSOES = Number(process.argv[3] ?? 3);
const CPS_BASE = Number(process.argv[4] ?? 2);
const DIAS_MAX = Number(process.argv[5] ?? 400);
const DT = 2;

const h = (s: number) => (s / 3600).toFixed(1) + 'h';

const j = new Jogo();
const e = j.estado;
let relogio = Date.UTC(2026, 0, 1);
e.salvoEm = relogio;

const cps = () => Math.max(CPS_BASE, CPS_SEGURAR[nivel(e, 'segurar')] * 0.5);

function producao(): number {
  const c = calcular(e);
  return c.eps + c.clique * cps();
}

function melhorCompra(): { tipo: 'item' | 'up'; id: string; custo: number } | null {
  const base = producao();
  let melhor: { tipo: 'item' | 'up'; id: string; custo: number; r: number } | null = null;
  for (const item of ITENS) {
    const custo = custoItem(item, e.itens[item.id], 1, j.calc.desconto);
    e.itens[item.id]++;
    const r = (producao() - base) / custo;
    e.itens[item.id]--;
    if (!melhor || r > melhor.r) melhor = { tipo: 'item', id: item.id, custo, r };
  }
  const ups = [...upgradesDisponiveis(e)].sort((a, b) => a.custo - b.custo).slice(0, 8);
  for (const u of ups) {
    e.upgrades.push(u.id);
    const r = (Math.max(producao() - base, base * 0.02)) / u.custo;
    e.upgrades.pop();
    if (!melhor || r > melhor.r) melhor = { tipo: 'up', id: u.id, custo: u.custo, r };
  }
  return melhor;
}

function comprar(): void {
  for (let i = 0; i < 40; i++) {
    const prox = j.proximoPlaneta();
    if (prox.situacao === 'disponivel') {
      if (e.energia >= prox.custo) j.viajar();
      else if (prox.custo < producao() * 600) break; // dá para juntar em até 10 min: espera
    }
    const m = melhorCompra();
    if (!m || m.custo > e.energia) break;
    if (m.tipo === 'item') j.comprarItem(m.id as ItemId, 1);
    else j.comprarUpgrade(m.id);
  }
}

function arvoreCompleta(): boolean {
  return NOS_PRESTIGIO.every((n) => nivel(e, n.id) >= n.niveisMax);
}

function gastarMateria(): void {
  for (;;) {
    const disp = NOS_PRESTIGIO.filter((n) => statusNo(e, n.id as NoId) === 'disponivel').sort((a, b) => custoNo(e, a.id) - custoNo(e, b.id));
    if (!disp.length) break;
    j.comprarNo(disp[0].id);
  }
}

// ---------- registro ----------
const ativo = () => e.stats.tempoJogado;
let dia = 1;
const chegadaPlaneta: Record<number, { t: number; dia: number }> = { 1: { t: 0, dia: 1 } };
const conquistas: { id: string; t: number; dia: number }[] = [];
const runs: { n: number; inicio: number; fim: number; planetaMax: number; ganho: number; planetas: Record<number, number> }[] = [];
let runAtual = { n: 1, inicio: 0, fim: 0, planetaMax: 1, ganho: 0, planetas: { 1: 0 } as Record<number, number> };
let ultimaNovidade = 0;
const paradas: { de: number; ate: number; dia: number; motivo: string }[] = [];
let zerou: { t: number; dia: number } | null = null;

function novidade(motivo: string): void {
  if (ativo() - ultimaNovidade > 3600) paradas.push({ de: ultimaNovidade, ate: ativo(), dia, motivo });
  ultimaNovidade = ativo();
}

j.eventos.on('planeta', ({ indice }) => {
  runAtual.planetas[indice] = ativo() - runAtual.inicio;
  runAtual.planetaMax = Math.max(runAtual.planetaMax, indice);
  if (!chegadaPlaneta[indice]) {
    chegadaPlaneta[indice] = { t: ativo(), dia };
    novidade(`chegou no planeta ${indice}`);
  }
});
j.eventos.on('conquista', ({ id }) => {
  conquistas.push({ id, t: ativo(), dia });
  novidade(`conquista ${id}`);
});
j.eventos.on('zerou', () => (zerou = { t: ativo(), dia }));

// ---------- loop ----------
for (dia = 1; dia <= DIAS_MAX && !zerou; dia++) {
  for (let s = 0; s < SESSOES && !zerou; s++) {
    const antesOff = e.energiaRun;
    const off = j.aplicarOffline(relogio);
    if (process.env.DET) console.log(`  [dia ${dia} s${s}] offline ${h(off.segundos)} → +${fmt(off.ganho)} (run tinha ${fmt(antesOff)}), EPS ${fmt(j.calc.eps)}, ME guardada ${fmt(e.materiaEscura, 0)}, P${e.planeta}`);
    comprar();
    let clique = 0;
    for (let t = 0; t < MIN_SESSAO * 60; t += DT) {
      j.tick(DT);
      clique += cps() * DT;
      while (clique >= 1) {
        j.clicar();
        clique--;
      }
      if (j.ovniAtivo) {
        if (nivel(e, 'raioTrator') > 0 || Math.random() < 0.8) j.capturarOvni();
        j.ovniTerminou();
      }
      comprar();
      // colapsar quando vale a pena (e enquanto a árvore não estiver completa)
      const ganho = j.ganhoColapso();
      if (j.podeColapsar() && ganho >= Math.max(10, e.materiaEscuraVida * 0.6)) {
        if (process.env.DET) console.log(`    colapso ${e.colapsos + 1} em ${h(ativo())}: +${fmt(ganho, 0)} ME, EPS ${fmt(j.calc.eps)}, clique ${fmt(j.calc.clique)}, P${e.planeta}, run ${((ativo() - runAtual.inicio) / 60).toFixed(0)}min`);
        runAtual.fim = ativo();
        runAtual.ganho = ganho;
        runs.push(runAtual);
        j.colapsar();
        gastarMateria();
        j.renascer();
        novidade(`colapso ${e.colapsos}`);
        runAtual = { n: runs.length + 1, inicio: ativo(), fim: 0, planetaMax: e.planeta, ganho: 0, planetas: { [e.planeta]: 0 } };
      }
      if (zerou) break;
    }
    relogio += MIN_SESSAO * 60 * 1000;
    e.salvoEm = relogio;
    relogio += ((24 * 60 - SESSOES * MIN_SESSAO) / SESSOES) * 60 * 1000;
  }
}
runAtual.fim = ativo();
runs.push(runAtual);

// ---------- relatório ----------
console.log(`\nJogador: ${SESSOES} sessões/dia de ${MIN_SESSAO} min (${h(SESSOES * MIN_SESSAO * 60)} por dia), ${CPS_BASE} cliques/s\n`);
console.log('Primeira chegada em cada planeta (tempo jogado / dia):');
for (const p of PLANETAS) {
  const c = chegadaPlaneta[p.indice];
  console.log(`  ${String(p.indice).padStart(2)} ${p.nome.padEnd(17)} ${c ? `${h(c.t).padStart(7)}  dia ${c.dia}` : '  nunca'}`);
}
console.log(`\nRuns (${runs.length}):`);
for (const r of runs.slice(0, 12).concat(runs.length > 12 ? runs.slice(-4) : [])) {
  const pl = Object.entries(r.planetas).map(([k, v]) => `P${k}@${(v / 60).toFixed(0)}m`).join(' ');
  console.log(`  run ${String(r.n).padStart(3)}: ${h(r.fim - r.inicio).padStart(6)} até P${r.planetaMax}, +${fmt(r.ganho, 0)} ME | ${pl}`);
}
const pct = (p: number) => conquistas[Math.ceil((CONQUISTAS.length * p) / 100) - 1];
console.log('\nConquistas:');
for (const p of [25, 50, 75, 90, 100]) {
  const c = pct(p);
  console.log(`  ${String(p).padStart(3)}%: ${c ? `${h(c.t)} (dia ${c.dia})` : 'não chegou'}`);
}
const faltam = CONQUISTAS.filter((c) => !e.conquistas.includes(c.id)).map((c) => c.id);
console.log(`  últimas 6: ${conquistas.slice(-6).map((c) => `${c.id}@${h(c.t)}`).join(', ')}`);
if (faltam.length) console.log(`  faltam (${faltam.length}): ${faltam.join(', ')}`);
console.log(zerou ? `\nZEROU com ${h((zerou as { t: number }).t)} jogadas, no dia ${(zerou as { dia: number }).dia}` : `\nNão zerou em ${DIAS_MAX} dias (${h(ativo())} jogadas)`);
console.log(`Colapsos: ${e.colapsos} | ME na vida: ${fmt(e.materiaEscuraVida, 0)} | Herança ${nivel(e, 'heranca')}/20 | itens: ${ITENS.map((i) => `${i.id}:${e.itens[i.id]}`).join(' ')}`);
console.log('\nMaiores trechos sem novidade (sem planeta novo, conquista ou colapso), em tempo jogado:');
for (const p of [...paradas].sort((a, b) => b.ate - b.de - (a.ate - a.de)).slice(0, 8)) {
  console.log(`  ${h(p.ate - p.de).padStart(6)} (de ${h(p.de)} a ${h(p.ate)}, dia ${p.dia}) até: ${p.motivo}`);
}
