<script lang="ts">
  import { jogo } from '../app';
  import { ui } from './ui.svelte';
  import { fmt, fmtInteiro, fmtTempo } from '../core/formatar';
  import { ITENS } from '../data/itens';

  const linhas = $derived.by(() => {
    ui.t;
    const e = jogo.estado;
    const s = e.stats;
    const c = jogo.calc;
    return [
      ['Energia nesta run', fmt(e.energiaRun)],
      ['Energia na vida toda', fmt(e.energiaVida)],
      ['Energia por segundo', fmt(jogo.epsAtual())],
      ['Energia por clique', fmt(jogo.cliqueAtual())],
      ['Maior clique', fmt(s.maiorClique)],
      ['Cliques (run / vida)', `${fmtInteiro(s.cliquesRun)} / ${fmtInteiro(s.cliquesVida)}`],
      ['Críticos (run / vida)', `${fmtInteiro(s.criticosRun)} / ${fmtInteiro(s.criticosVida)}`],
      ['Chance de crítico', `${(c.chanceCrit * 100).toFixed(0)}% (×${c.multCrit})`],
      ['Itens comprados', fmtInteiro(ITENS.reduce((t, i) => t + e.itens[i.id], 0))],
      ['Upgrades comprados', `${e.upgrades.length}/62`],
      ['OVNIs capturados', fmtInteiro(s.ovnis)],
      ['Meteoros destruídos', fmtInteiro(s.meteoros)],
      ['Constelações completas', fmtInteiro(s.constelacoes)],
      ['Auroras absorvidas', fmtInteiro(s.auroras)],
      ['Tempo nesta run', fmtTempo(s.tempoRun)],
      ['Tempo jogado', fmtTempo(s.tempoJogado)],
      ['Planeta mais longe', `${e.planetaMaxVida}`],
      ['Colapsos', fmtInteiro(e.colapsos)],
      ['Colapso mais rápido', s.melhorColapso === null ? '—' : fmtTempo(s.melhorColapso)],
      ['Matéria Escura (total ganha)', fmt(e.materiaEscuraVida, 0)],
      ['Multiplicador do planeta', `×${c.multPlaneta.toFixed(2)}`],
      ['Multiplicador de prestígio', `×${fmt(c.multPrestigio)}`],
      ['Multiplicador de conquistas', `×${c.multConquistas.toFixed(2)}`],
    ];
  });
</script>

<dl>
  {#each linhas as [k, valor]}
    <dt>{k}</dt>
    <dd class="num">{valor}</dd>
  {/each}
</dl>

<style>
  dl {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 16px;
  }
  dt,
  dd {
    padding: 7px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    font-size: 13.5px;
  }
  dt {
    color: var(--texto-suave);
  }
  dd {
    text-align: right;
    font-size: 13px;
  }
</style>
