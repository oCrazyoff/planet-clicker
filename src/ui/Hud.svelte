<script lang="ts">
  import { onMount } from 'svelte';
  import { jogo } from '../app';
  import { ui } from './ui.svelte';
  import { fmt } from '../core/formatar';
  import { colapsoLiberado, progressoPlaneta, ENERGIA_COLAPSO } from '../core/economia';
  import { planetaDef } from '../data/planetas';
  import Icone from './Icone.svelte';

  const v = $derived.by(() => {
    ui.t;
    const e = jogo.estado;
    const c = jogo.calc;
    const prox = jogo.proximoPlaneta();
    return {
      energia: e.energia,
      eps: jogo.epsAtual(),
      clique: jogo.cliqueAtual(),
      planeta: planetaDef(e.planeta),
      prox,
      podeViajar: prox.situacao === 'disponivel' && e.energia >= prox.custo,
      progViagem: prox.custo > 0 ? Math.min(1, e.energia / prox.custo) : 0,
      progresso: progressoPlaneta(e),
      combo: jogo.combo,
      comboMax: c.comboMax,
      buffs: e.buffs.map((b) => ({ ...b })),
      eco: jogo.multEco() > 1 ? 600 - e.stats.tempoRun : 0,
      liberado: colapsoLiberado(e),
      ganho: jogo.ganhoColapso(),
      energiaRun: e.energiaRun,
    };
  });

  let exibido = $state(jogo.estado.energia);

  onMount(() => {
    let raf = 0;
    let antes = performance.now();
    const passo = (agora: number) => {
      const dt = (agora - antes) / 1000;
      antes = agora;
      const alvo = jogo.estado.energia;
      const dif = alvo - exibido;
      if (Math.abs(dif) <= Math.max(1, Math.abs(alvo) * 1e-4)) exibido = alvo;
      else exibido += dif * Math.min(1, dt * 10);
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="hud">
  <div class="energia-bloco">
    <div class="valor num" style:--brilho={v.planeta.corDestaque}>
      <Icone n="power-lightning" cor="var(--destaque)" tamanho="0.62em" />
      {fmt(exibido)}
    </div>
    <div class="taxas">
      <span title="Energia por segundo"><b class="num">{fmt(v.eps)}</b> por segundo</span>
      <span class="sep">•</span>
      <span title="Energia por clique"><b class="num">{fmt(v.clique)}</b> por clique</span>
    </div>
  </div>

  <div class="planeta painel" style:--cor={v.planeta.corDestaque}>
    <button class="linha" onclick={() => (ui.modal = 'mapa')} title="Abrir o mapa da galáxia">
      <span class="num indice">{v.planeta.indice}</span>
      <span class="nome titulo">{v.planeta.nome}</span>
      <span class="bonus"><Icone n="sparkles" /> {v.planeta.bonus}</span>
      <span class="mapa"><Icone n="p-mapa" /></span>
    </button>

    {#if v.prox.def}
      {#if v.prox.situacao === 'longe'}
        <div class="prox">
          <span>Descobrindo <b>{v.prox.def.nome}</b></span>
          <span class="num">{fmt(v.energiaRun)} / {fmt(v.prox.def.energiaNecessaria)}</span>
        </div>
        <div class="barra"><div class="preenchido" style:width="{v.progresso * 100}%"></div></div>
      {:else if v.prox.situacao === 'disponivel'}
        <button
          class="viajar"
          class:pode={v.podeViajar}
          style:--cor-prox={v.prox.def.corDestaque}
          style:--k={v.progViagem}
          onclick={() => (ui.modal = 'mapa')}
        >
          <Icone n="p-viajar" tamanho="1.1em" />
          <span>Viajar para <b>{v.prox.def.nome}</b></span>
          <span class="custo num"><Icone n="power-lightning" /> {fmt(v.prox.custo)}</span>
        </button>
      {:else if v.prox.situacao === 'bloqueado-horizonte'}
        <div class="prox"><span><Icone n="padlock" /> {v.prox.def.nome}: precisa do nó Horizonte de Eventos</span></div>
      {/if}
    {:else}
      <div class="prox"><span><Icone n="star-formation" /> Você está no centro da galáxia</span></div>
    {/if}
  </div>

  {#if v.buffs.length || v.eco > 0 || v.combo > 1.01}
    <div class="chips">
      {#if v.combo > 1.01}
        <div class="chip combo" style:--k={(v.combo - 1) / Math.max(0.01, v.comboMax - 1)}>
          <Icone n="flame" /> Combo <b class="num">×{v.combo.toFixed(2)}</b>
        </div>
      {/if}
      {#each v.buffs as b, i (i)}
        <div class="chip buff" class:ruim={b.tipo === 'tempestade' || b.tipo === 'sobrecarga' || b.mult < 1} style:--k={b.restante / b.total}>
          {#if b.tipo === 'producao'}
            <Icone n="power-lightning" /> Produção <b class="num">×{b.mult}</b>
          {:else if b.tipo === 'clique'}
            <Icone n={b.mult < 1 ? 'static-waves' : 'click'} /> Clique <b class="num">×{b.mult}</b>
          {:else if b.tipo === 'desconto'}
            <Icone n="price-tag" /> Preços <b class="num">−{Math.round((1 - b.mult) * 100)}%</b>
          {:else if b.tipo === 'tempestade'}
            <Icone n="sun-radiations" /> Tempestade solar
          {:else}
            <Icone n="lightning-dissipation" /> Sobrecarga
          {/if}
          <span class="tempo num">{Math.ceil(b.restante)}s</span>
        </div>
      {/each}
      {#if v.eco > 0}
        <div class="chip eco"><Icone n="empty-hourglass" /> Eco do Horizonte ×2 <span class="tempo num">{Math.ceil(v.eco / 60)}min</span></div>
      {/if}
    </div>
  {/if}

  {#if v.liberado}
    <button class="colapso" class:pronto={v.ganho > 0} disabled={v.ganho <= 0} onclick={() => (ui.modal = 'colapso')}>
      <Icone n="eclipse" tamanho="1.2em" />
      {#if v.ganho > 0}
        <span>Romper a singularidade</span>
        <b class="num">+{fmt(v.ganho, 0)} ME</b>
      {:else}
        <span>Singularidade estável: gere {fmt(ENERGIA_COLAPSO)} nesta run</span>
      {/if}
    </button>
  {/if}
</div>

<style>
  .hud {
    position: absolute;
    top: 14px;
    left: 0;
    right: var(--loja);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    pointer-events: none;
    z-index: 5;
  }
  .hud > :global(*) {
    pointer-events: auto;
  }
  .energia-bloco {
    text-align: center;
    pointer-events: none !important;
  }
  .valor {
    font-size: clamp(30px, 4.6vw, 54px);
    font-weight: 900;
    line-height: 1;
    text-shadow: 0 0 28px color-mix(in srgb, var(--brilho) 60%, transparent), 0 2px 0 rgba(0, 0, 0, 0.4);
    color: white;
    display: flex;
    align-items: center;
    gap: 8px;
    justify-content: center;
  }
  .taxas {
    margin-top: 8px;
    color: var(--texto-suave);
    font-size: 13px;
    display: flex;
    gap: 8px;
    justify-content: center;
  }
  .taxas b {
    color: var(--texto);
    font-size: 14px;
  }
  .sep {
    opacity: 0.4;
  }
  .planeta {
    width: min(480px, 94%);
    padding: 9px 12px 10px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .linha {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    text-align: left;
  }
  .indice {
    background: var(--cor);
    color: #08101c;
    font-weight: 900;
    font-size: 11px;
    border-radius: 6px;
    padding: 2px 6px;
  }
  .nome {
    font-weight: 700;
    font-size: 14px;
    color: var(--cor);
    white-space: nowrap;
  }
  .bonus {
    flex: 1;
    min-width: 0;
    font-size: 11.5px;
    color: var(--texto-suave);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .mapa {
    color: var(--texto-suave);
    font-size: 16px;
  }
  .linha:hover .mapa {
    color: var(--cor);
  }
  .prox {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    color: var(--texto-suave);
  }
  .prox b {
    color: var(--texto);
  }
  .barra {
    height: 6px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.07);
    overflow: hidden;
  }
  .preenchido {
    height: 100%;
    background: linear-gradient(90deg, color-mix(in srgb, var(--cor) 60%, transparent), var(--cor));
    box-shadow: 0 0 12px var(--cor);
    border-radius: 6px;
    transition: width 0.3s ease;
  }
  .viajar {
    --k: 0;
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 10px;
    font-size: 13px;
    border: 1px solid color-mix(in srgb, var(--cor-prox) 45%, transparent);
    background: rgba(255, 255, 255, 0.04);
    color: var(--texto);
  }
  .viajar::before {
    content: '';
    position: absolute;
    inset: 0;
    width: calc(var(--k) * 100%);
    background: color-mix(in srgb, var(--cor-prox) 18%, transparent);
    transition: width 0.3s;
  }
  .viajar > :global(*) {
    position: relative;
  }
  .viajar b {
    color: var(--cor-prox);
  }
  .viajar .custo {
    margin-left: auto;
    font-weight: 700;
  }
  .viajar.pode {
    background: color-mix(in srgb, var(--cor-prox) 22%, transparent);
    border-color: var(--cor-prox);
    animation: brilho-viagem 1.6s ease-in-out infinite;
  }
  @keyframes brilho-viagem {
    50% {
      box-shadow: 0 0 22px color-mix(in srgb, var(--cor-prox) 70%, transparent);
    }
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: center;
  }
  .chip {
    --k: 1;
    position: relative;
    overflow: hidden;
    padding: 5px 10px;
    border-radius: 999px;
    font-size: 12.5px;
    background: rgba(21, 26, 46, 0.8);
    border: 1px solid var(--borda);
    animation: aparecer 0.25s ease;
  }
  .chip::before {
    content: '';
    position: absolute;
    inset: 0;
    width: calc(var(--k) * 100%);
    background: currentColor;
    opacity: 0.14;
  }
  .chip.combo {
    color: #ff9f43;
  }
  .chip.buff {
    color: var(--verde);
  }
  .chip.buff.ruim {
    color: #ff6b5f;
  }
  .chip.eco {
    color: var(--roxo-claro);
  }
  .tempo {
    opacity: 0.7;
    margin-left: 4px;
    font-size: 11px;
  }
  .colapso {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(30, 14, 52, 0.85);
    border: 1px solid rgba(195, 139, 255, 0.35);
    color: var(--roxo-claro);
    font-size: 13px;
    font-weight: 600;
    transition: transform 0.15s ease;
  }
  .colapso.pronto {
    color: white;
    background: linear-gradient(135deg, rgba(123, 63, 228, 0.9), rgba(60, 20, 110, 0.9));
    animation: brilhar-roxo 2s ease-in-out infinite;
  }
  .colapso.pronto:hover {
    transform: scale(1.04);
  }
  .colapso:disabled {
    opacity: 0.75;
  }
  @media (max-width: 820px) {
    .hud {
      right: 0;
      top: 8px;
      gap: 6px;
    }
    .planeta {
      padding: 6px 10px 7px;
      gap: 5px;
    }
    .bonus {
      display: none;
    }
    .linha .mapa {
      margin-left: auto;
    }
  }
</style>
