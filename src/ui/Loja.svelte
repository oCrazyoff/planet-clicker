<script lang="ts">
  import { jogo } from '../app';
  import { ui } from './ui.svelte';
  import { fmt } from '../core/formatar';
  import { upgradesDisponiveis } from '../core/economia';
  import { ITENS } from '../data/itens';
  import { UPGRADES } from '../data/upgrades';
  import { nivel } from '../core/estado';
  import type { ItemDef, UpgradeDef } from '../core/tipos';
  import type { QtdCompra } from '../core/jogo';
  import { sons } from '../audio/sons';
  import Icone from './Icone.svelte';
  import Arte from './Arte.svelte';
  import { ARTES } from './icones-dados';
  import { onMount } from 'svelte';
  import { palco } from '../app';

  const QTDS: QtdCompra[] = [1, 10, 100, 'max'];
  const TIERS = [1, 10, 25, 50];

  const COR_CATEGORIA: Record<string, string> = {
    item: '#4fd1ff',
    clique: '#ff9f43',
    global: '#ffc857',
    sinergia: '#5de88f',
    ovni: '#b388ff',
  };

  const v = $derived.by(() => {
    ui.t;
    const e = jogo.estado;
    const c = jogo.calc;
    const eps = c.eps;
    const cliqueTotal = c.clique;
    const itens = ITENS.map((item) => {
      const qtd = e.itens[item.id];
      const n = jogo.qtdParaComprar(item.id, ui.qtd);
      const custo = jogo.custoCompra(item.id, ui.qtd);
      const unidade = c.ganhoUnidade[item.id];
      const total = unidade * qtd;
      const parte = item.tipo === 'passivo' ? (eps > 0 ? total / eps : 0) : cliqueTotal > 0 ? total / cliqueTotal : 0;
      const proxTier = TIERS.find((t) => t > qtd);
      const tierAnterior = [...TIERS].reverse().find((t) => t <= qtd) ?? 0;
      return {
        item,
        qtd,
        n,
        custo,
        unidade,
        parte,
        visto: e.itensVistos.includes(item.id) || qtd > 0,
        podeComprar: custo <= e.energia,
        proxTier,
        progTier: proxTier ? (qtd - tierAnterior) / (proxTier - tierAnterior) : 1,
      };
    });
    const ups = upgradesDisponiveis(e).map((u) => ({ u, pode: jogo.custoUpgrade(u) <= e.energia }));
    return { itens, ups, promo: jogo.temBuff('desconto'), energia: e.energia, todos: e.upgrades.length >= UPGRADES.length, lote: nivel(e, 'compraLote') > 0 };
  });

  let dica = $state<{ x: number; y: number; titulo: string; texto: string; extra?: string; cor?: string } | null>(null);
  let selecionado = $state<string | null>(null);
  let toque = false;

  const LARGURA_DICA = 240;

  /** A dica nasce já no lugar certo: à esquerda do botão, sem sair da tela. */
  function posDica(ev: MouseEvent) {
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: Math.max(8, r.left - LARGURA_DICA - 12), y: Math.min(r.top, innerHeight - 140) };
  }

  function mostrarDicaUpgrade(ev: MouseEvent, u: UpgradeDef) {
    dica = {
      ...posDica(ev),
      titulo: u.nome,
      texto: u.descricao,
      extra: `${fmt(jogo.custoUpgrade(u))} de energia`,
      cor: COR_CATEGORIA[u.categoria],
    };
  }

  function mostrarDicaItem(ev: MouseEvent, item: ItemDef, visto: boolean) {
    const p = posDica(ev);
    dica = visto
      ? { ...p, titulo: item.nome, texto: item.descricao, extra: item.tipo === 'clique' ? 'Item de clique' : 'Item passivo' }
      : { ...p, titulo: '???', texto: 'Junte mais energia para descobrir.' };
  }

  function comprarUpgrade(u: UpgradeDef) {
    if (toque && selecionado !== u.id) {
      selecionado = u.id;
      return;
    }
    if (jogo.comprarUpgrade(u.id)) {
      selecionado = null;
      dica = null;
      ui.t++;
    } else sons.tocar('erro');
  }

  function comprarTodos() {
    sons.destravar();
    const n = jogo.comprarTodosUpgrades();
    if (n === 0) sons.tocar('erro');
    selecionado = null;
    dica = null;
    ui.t++;
  }

  function comprarItem(id: ItemDef['id']) {
    sons.destravar();
    if (jogo.comprarItem(id, ui.qtd)) ui.t++;
    else sons.tocar('erro');
  }

  // No celular a loja é uma gaveta: o palco reposiciona o planeta conforme ela abre e fecha.
  let loja: HTMLElement;
  onMount(() => {
    const obs = new ResizeObserver(() => {
      const mobile = innerWidth < 820;
      palco.definirGaveta(mobile ? innerHeight - loja.getBoundingClientRect().top : 0);
    });
    obs.observe(loja);
    return () => obs.disconnect();
  });

  // Gaveta: a setinha abre/fecha e a barra de cima pode ser arrastada (para cima cresce, para baixo diminui).
  const FECHADA = 76; // altura da gaveta recolhida (barra da setinha + abas)
  const CHAVE_ALTURA = 'planet-clicker-gaveta';
  let alturaGaveta = $state<number | null>(lerAltura());
  let arrastando = $state(false);
  let arrasto: { id: number; y0: number; h0: number; moveu: boolean; yAnt: number; tAnt: number; vel: number } | null = null;

  function lerAltura(): number | null {
    const n = Number(localStorage.getItem(CHAVE_ALTURA));
    return n > 0 ? n : null;
  }
  function alturaMax(): number {
    return Math.round(innerHeight * 0.62); // não passa por cima dos botões do menu lateral
  }
  function alturaMin(): number {
    return Math.min(170, alturaMax());
  }

  function apertarAlca(e: PointerEvent) {
    if (innerWidth >= 820 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const h0 = loja.getBoundingClientRect().height;
    arrasto = { id: e.pointerId, y0: e.clientY, h0, moveu: false, yAnt: e.clientY, tAnt: e.timeStamp, vel: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function moverAlca(e: PointerEvent) {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const dy = e.clientY - arrasto.y0;
    if (!arrasto.moveu && Math.abs(dy) < 6) return;
    if (!arrasto.moveu) {
      arrasto.moveu = true;
      arrastando = true;
      ui.gavetaAberta = true; // durante o arrasto o conteúdo aparece conforme a gaveta sobe
    }
    const dt = e.timeStamp - arrasto.tAnt;
    if (dt > 0) arrasto.vel = (e.clientY - arrasto.yAnt) / dt;
    arrasto.yAnt = e.clientY;
    arrasto.tAnt = e.timeStamp;
    alturaGaveta = Math.max(FECHADA, Math.min(alturaMax(), arrasto.h0 - dy));
  }
  function soltarAlca(e: PointerEvent) {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const { moveu, h0, vel } = arrasto;
    arrasto = null;
    arrastando = false;
    if (!moveu) {
      ui.gavetaAberta = !ui.gavetaAberta; // toque simples: abre/fecha
      return;
    }
    const h = alturaGaveta ?? h0;
    // puxão rápido decide sozinho; senão, abaixo de um limite ela recolhe
    if (vel > 0.6 || (vel > -0.6 && h < alturaMin() - 30)) {
      ui.gavetaAberta = false;
      alturaGaveta = h0 > FECHADA + 10 ? h0 : lerAltura();
    } else {
      ui.gavetaAberta = true;
      alturaGaveta = Math.max(alturaMin(), h);
      localStorage.setItem(CHAVE_ALTURA, String(Math.round(alturaGaveta)));
    }
  }

  function escolherAba(aba: 'itens' | 'upgrades') {
    if (ui.gavetaAberta && ui.abaMobile === aba) ui.gavetaAberta = false;
    else {
      ui.abaMobile = aba;
      ui.gavetaAberta = true;
    }
  }

  const sel = $derived(v.ups.find((x) => x.u.id === selecionado)?.u ?? null);
</script>

<aside
  class="loja painel"
  class:aba-upgrades={ui.abaMobile === 'upgrades'}
  class:fechada={!ui.gavetaAberta}
  class:arrastando
  style:--altura-gaveta={alturaGaveta ? `${Math.min(alturaGaveta, alturaMax())}px` : null}
  bind:this={loja}
>
  <button
    class="alca"
    onpointerdown={apertarAlca}
    onpointermove={moverAlca}
    onpointerup={soltarAlca}
    onpointercancel={soltarAlca}
    onclick={(e) => { if (e.detail === 0) ui.gavetaAberta = !ui.gavetaAberta; }}
    aria-label={ui.gavetaAberta ? 'Recolher loja' : 'Abrir loja'}
    aria-expanded={ui.gavetaAberta}
  >
    <span class="seta" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </span>
  </button>
  <div class="abas-mobile">
    <button class:ativo={ui.gavetaAberta && ui.abaMobile === 'itens'} onclick={() => escolherAba('itens')}>
      Itens {#if v.itens.some((x) => x.visto && x.podeComprar)}<span class="ponto"></span>{/if}
    </button>
    <button class:ativo={ui.gavetaAberta && ui.abaMobile === 'upgrades'} onclick={() => escolherAba('upgrades')}>
      Upgrades {#if v.ups.some((x) => x.pode)}<span class="ponto"></span>{/if}
    </button>
  </div>

  <section class="upgrades">
    <header>
      <h2 class="titulo">Upgrades</h2>
      <span class="contagem">{v.ups.length} disponíveis</span>
      {#if v.lote && v.ups.length > 0}
        <button class="lote" disabled={!v.ups.some((x) => x.pode)} onclick={comprarTodos} title="Compra todos os upgrades que der, do mais barato ao mais caro">
          <Icone n="shopping-cart" /> Comprar todos
        </button>
      {/if}
    </header>
    {#if v.todos}
      <div class="parabens">
        <Icone n="laurel-crown" tamanho="34px" cor="#ffc857" />
        <div>
          <b>Todos os {UPGRADES.length} upgrades comprados!</b>
          <p>Parabéns, comandante. Não sobrou nenhuma tecnologia na galáxia para você descobrir.</p>
        </div>
      </div>
    {:else if v.ups.length === 0}
      <p class="vazio">Compre itens e avance de planeta para liberar upgrades.</p>
    {:else}
      <div class="grade">
        {#each v.ups as { u, pode } (u.id)}
          <button
            class="up"
            class:com-arte={ARTES.has(u.id)}
            class:pode
            class:sel={selecionado === u.id}
            style:--cor={COR_CATEGORIA[u.categoria]}
            onpointerdown={(e) => (toque = e.pointerType === 'touch')}
            onclick={() => comprarUpgrade(u)}
            onmouseenter={(e) => mostrarDicaUpgrade(e, u)}
            onmouseleave={() => (dica = null)}
            aria-label={u.nome}
          >
            <span class="ic"><Arte id={u.id} icone={u.icone} cor="var(--cor)" /></span>
            {#if u.tier}<span class="tier num">{['I', 'II', 'III', 'IV'][u.tier - 1]}</span>{/if}
          </button>
        {/each}
      </div>
      {#if sel}
        <div class="info-sel">
          <b>{sel.nome}</b> · {sel.descricao} · <span class="num" class:promo={v.promo}>{fmt(jogo.custoUpgrade(sel))}</span> <Icone n="power-lightning" cor="var(--destaque)" />
          <span class="toque">toque de novo para comprar</span>
        </div>
      {/if}
    {/if}
  </section>

  <section class="itens">
    <header>
      <h2 class="titulo">Itens</h2>
      <div class="qtds">
        {#each QTDS as q}
          <button class:ativo={ui.qtd === q} onclick={() => (ui.qtd = q)}>{q === 'max' ? 'MÁX' : `×${q}`}</button>
        {/each}
      </div>
    </header>
    <div class="lista">
      {#each v.itens as it (it.item.id)}
        <button
          class="item"
          class:pode={it.podeComprar && it.visto}
          class:oculto={!it.visto}
          disabled={!it.visto}
          onclick={() => comprarItem(it.item.id)}
          onmouseenter={(e) => mostrarDicaItem(e, it.item, it.visto)}
          onmouseleave={() => (dica = null)}
        >
          <div class="icone" class:clique={it.item.tipo === 'clique'}>
            <span class="img"><Arte id={it.item.id} icone={it.item.icone} silhueta={!it.visto} cor={!it.visto ? '#05060c' : it.item.tipo === 'clique' ? '#ffb066' : '#7af0a8'} /></span>
            {#if it.qtd > 0}<span class="qtd num">{it.qtd}</span>{/if}
          </div>
          <div class="meio">
            <div class="nome">
              {it.visto ? it.item.nome : '???'}
              <span class="tipo" class:clique={it.item.tipo === 'clique'}><Icone n={it.item.tipo === 'clique' ? 'click' : 'sands-of-time'} /></span>
            </div>
            <div class="ganho">
              {#if it.visto}
                +{fmt(it.unidade)} {it.item.tipo === 'clique' ? '/clique' : '/s'} cada
                {#if it.qtd > 0}<span class="parte">· {(it.parte * 100).toFixed(it.parte < 0.1 ? 1 : 0)}%</span>{/if}
              {:else}
                item desconhecido
              {/if}
            </div>
            {#if it.visto && it.proxTier}
              <div class="tier-barra" title="Próximo upgrade com {it.proxTier}">
                <div style:width="{it.progTier * 100}%"></div>
              </div>
            {/if}
          </div>
          <div class="preco">
            {#if ui.qtd !== 1 && it.visto}<span class="n num">×{it.n}</span>{/if}
            <span class="num valor" class:promo={v.promo}><Icone n="power-lightning" /> {fmt(it.custo)}</span>
            {#if it.visto && !it.podeComprar}
              <span class="falta num">faltam {fmt(it.custo - v.energia)}</span>
            {:else if it.visto}
              <span class="compravel">comprar</span>
            {/if}
          </div>
        </button>
      {/each}
    </div>
  </section>
</aside>

{#if dica}
  <div class="dica painel" style:left="{dica.x}px" style:top="{dica.y}px" style:--cor={dica.cor ?? 'var(--destaque)'}>
    <b>{dica.titulo}</b>
    <p>{dica.texto}</p>
    {#if dica.extra}<span class="extra num">{dica.extra}</span>{/if}
  </div>
{/if}

<style>
  .loja {
    position: absolute;
    top: 12px;
    right: 12px;
    bottom: 12px;
    width: calc(var(--loja) - 24px);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    z-index: 6;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 14px 16px 10px;
  }
  h2 {
    font-size: 14px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--texto-suave);
  }
  .lote {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    font-weight: 800;
    padding: 5px 10px;
    border-radius: 8px;
    color: #06140c;
    background: #5de88f;
    box-shadow: 0 0 12px rgba(93, 232, 143, 0.35);
  }
  .lote:disabled {
    color: var(--texto-fraco);
    background: rgba(255, 255, 255, 0.06);
    box-shadow: none;
    cursor: not-allowed;
  }
  .contagem {
    font-size: 12px;
    color: var(--texto-fraco);
  }
  .upgrades {
    border-bottom: 1px solid var(--borda);
    flex-shrink: 0;
    max-height: 36%;
    display: flex;
    flex-direction: column;
  }
  .parabens {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0 14px 14px;
    padding: 12px 14px;
    border-radius: 12px;
    background: linear-gradient(135deg, rgba(255, 200, 87, 0.18), rgba(255, 159, 67, 0.05));
    border: 1px solid rgba(255, 200, 87, 0.45);
    box-shadow: 0 0 20px rgba(255, 200, 87, 0.15);
    animation: aparecer 0.4s ease;
  }
  .parabens b {
    color: #ffc857;
    font-size: 14px;
  }
  .parabens p {
    font-size: 12.5px;
    color: var(--texto-suave);
    margin-top: 3px;
    line-height: 1.4;
  }
  .vazio {
    padding: 0 16px 14px;
    font-size: 13px;
    color: var(--texto-fraco);
  }
  .grade {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
    gap: 7px;
    /* folga em cima para o botão subir no hover sem ser cortado */
    padding: 6px 14px 14px;
    overflow-y: auto;
  }
  /* com ilustração: a moldura já vem desenhada na arte */
  .up.com-arte {
    padding: 0;
    border: none;
    background: none;
    box-shadow: none;
    filter: grayscale(0.85) brightness(0.7);
    opacity: 0.75;
  }
  .up.com-arte.pode {
    filter: none;
    opacity: 1;
    background: none;
    box-shadow: 0 0 14px color-mix(in srgb, var(--cor) 45%, transparent);
  }
  .up.com-arte .ic {
    display: block;
    width: 100%;
    height: 100%;
  }
  .icone .img {
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.5));
  }
  .up {
    position: relative;
    aspect-ratio: 1;
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid color-mix(in srgb, var(--cor) 25%, transparent);
    font-size: 22px;
    opacity: 0.5;
    filter: grayscale(0.6);
    transition: transform 0.12s ease, opacity 0.2s, filter 0.2s;
    animation: aparecer 0.3s ease;
  }
  .up.pode {
    opacity: 1;
    filter: none;
    background: color-mix(in srgb, var(--cor) 14%, transparent);
    border-color: color-mix(in srgb, var(--cor) 70%, transparent);
    box-shadow: 0 0 14px color-mix(in srgb, var(--cor) 35%, transparent);
  }
  .up:hover {
    transform: translateY(-2px) scale(1.06);
  }
  .up.sel {
    outline: 2px solid var(--cor);
  }
  .tier {
    position: absolute;
    right: 3px;
    bottom: 2px;
    font-size: 8.5px;
    font-weight: 900;
    color: var(--cor);
  }
  .info-sel {
    font-size: 12px;
    padding: 0 14px 12px;
    color: var(--texto-suave);
  }
  .info-sel .toque {
    display: block;
    color: var(--destaque);
    font-size: 11px;
    margin-top: 2px;
  }
  .itens {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .qtds {
    display: flex;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 8px;
    padding: 2px;
  }
  .qtds button {
    font-size: 11.5px;
    font-weight: 700;
    padding: 4px 8px;
    border-radius: 6px;
    color: var(--texto-suave);
  }
  .qtds button.ativo {
    background: var(--destaque);
    color: #06101c;
  }
  .lista {
    overflow-y: auto;
    padding: 0 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 9px 10px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.025);
    border: 1px solid transparent;
    text-align: left;
    position: relative;
    transition: opacity 0.2s, background 0.2s, border-color 0.2s, box-shadow 0.2s, transform 0.1s;
  }
  /* sem energia: continua legível, mas apagado e com o preço em vermelho */
  .item:not(.pode):not(.oculto) {
    cursor: not-allowed;
  }
  .item:not(.pode):not(.oculto) .icone {
    filter: grayscale(0.85) brightness(0.65);
  }
  .item:not(.pode):not(.oculto) .nome {
    color: var(--texto-suave);
  }
  /* dá para comprar: verde, com barra na esquerda e brilho */
  .item.pode {
    background: linear-gradient(90deg, rgba(93, 232, 143, 0.14), rgba(93, 232, 143, 0.03));
    border-color: rgba(93, 232, 143, 0.55);
    box-shadow: 0 0 14px rgba(93, 232, 143, 0.12);
    animation: ficou-compravel 0.6s ease;
  }
  .item.pode::before {
    content: '';
    position: absolute;
    left: -1px;
    top: 10px;
    bottom: 10px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: #5de88f;
    box-shadow: 0 0 8px #5de88f;
  }
  .item.pode:hover {
    background: linear-gradient(90deg, rgba(93, 232, 143, 0.22), rgba(93, 232, 143, 0.06));
    transform: translateX(-2px);
  }
  @keyframes ficou-compravel {
    0% {
      box-shadow: 0 0 0 rgba(93, 232, 143, 0);
    }
    40% {
      box-shadow: 0 0 22px rgba(93, 232, 143, 0.55);
    }
  }
  .item:active:not(:disabled) {
    transform: scale(0.98);
  }
  .item.oculto {
    opacity: 0.35;
  }
  .icone {
    position: relative;
    width: 46px;
    height: 46px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    font-size: 25px;
    background: linear-gradient(135deg, rgba(93, 232, 143, 0.15), rgba(93, 232, 143, 0.04));
    border: 1px solid rgba(93, 232, 143, 0.25);
    flex-shrink: 0;
  }
  .icone.clique {
    background: linear-gradient(135deg, rgba(255, 159, 67, 0.18), rgba(255, 159, 67, 0.04));
    border-color: rgba(255, 159, 67, 0.3);
  }
  .qtd {
    position: absolute;
    bottom: -5px;
    right: -6px;
    font-size: 10.5px;
    font-weight: 900;
    background: var(--painel-solido);
    border: 1px solid var(--borda-forte);
    border-radius: 7px;
    padding: 1px 5px;
  }
  .meio {
    flex: 1;
    min-width: 0;
  }
  .nome {
    font-weight: 600;
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tipo {
    font-size: 11px;
    opacity: 0.8;
  }
  .ganho {
    font-size: 11.5px;
    color: var(--texto-suave);
    margin-top: 2px;
  }
  .parte {
    color: var(--texto-fraco);
  }
  .tier-barra {
    height: 3px;
    background: rgba(255, 255, 255, 0.06);
    border-radius: 3px;
    margin-top: 5px;
    overflow: hidden;
  }
  .tier-barra div {
    height: 100%;
    background: var(--dourado);
    border-radius: 3px;
  }
  .preco {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    font-size: 13px;
    flex-shrink: 0;
  }
  /* Desconto celeste da aurora: preço em verde */
  .promo {
    color: var(--verde) !important;
    text-shadow: 0 0 8px rgba(93, 255, 176, 0.45);
  }
  .preco .valor {
    font-weight: 800;
    color: #5de88f;
    white-space: nowrap;
  }
  .item:not(.pode) .preco .valor {
    color: #ff7a8a;
  }
  .falta {
    font-size: 10.5px;
    color: var(--texto-fraco);
    white-space: nowrap;
  }
  .compravel {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #06140c;
    background: #5de88f;
    border-radius: 6px;
    padding: 1px 6px;
    margin-top: 2px;
  }
  .preco .n {
    font-size: 10.5px;
    color: var(--texto-fraco);
  }
  .dica {
    position: fixed;
    width: 240px;
    padding: 10px 12px;
    pointer-events: none;
    z-index: 50;
    border-color: color-mix(in srgb, var(--cor) 50%, transparent);
    animation: dica-entra 0.15s ease;
    background: rgba(16, 20, 38, 0.95);
  }
  .dica b {
    color: var(--cor);
    font-size: 14px;
  }
  .dica p {
    font-size: 12.5px;
    color: var(--texto-suave);
    margin-top: 4px;
    line-height: 1.4;
  }
  .dica .extra {
    display: block;
    margin-top: 6px;
    font-size: 12px;
    color: var(--texto);
  }
  @keyframes dica-entra {
    from {
      opacity: 0;
    }
  }
  .abas-mobile,
  .alca {
    display: none;
  }
  .ponto {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--dourado);
    margin-left: 4px;
    vertical-align: middle;
  }

  @media (max-width: 820px) {
    .loja {
      top: auto;
      left: 8px;
      right: 8px;
      bottom: 8px;
      width: auto;
      height: var(--altura-gaveta, 44%);
      transition: height 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .loja.arrastando {
      transition: none;
    }
    .loja.fechada {
      height: 76px;
    }
    .loja.fechada .upgrades,
    .loja.fechada .itens {
      visibility: hidden;
    }
    /* barra de cima inteira: toque abre/fecha, arrastar muda o tamanho */
    .alca {
      display: grid;
      place-items: center;
      height: 30px;
      width: 100%;
      flex-shrink: 0;
      touch-action: none;
      cursor: grab;
      -webkit-tap-highlight-color: transparent;
    }
    .loja.arrastando .alca {
      cursor: grabbing;
    }
    .seta {
      display: grid;
      place-items: center;
      width: 52px;
      height: 24px;
      margin-top: 4px;
      border-radius: 12px;
      color: var(--texto);
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.14);
      transition: transform 0.3s ease, background 0.15s;
    }
    .alca:active .seta {
      background: rgba(255, 255, 255, 0.18);
    }
    /* aberta: seta para baixo (vai descer); fechada: seta para cima (vai subir) */
    .loja.fechada .seta {
      transform: rotate(180deg);
    }
    .abas-mobile {
      display: flex;
      padding: 0 6px;
      gap: 4px;
    }
    .abas-mobile button {
      flex: 1;
      padding: 8px;
      border-radius: 9px;
      font-weight: 700;
      font-size: 13px;
      color: var(--texto-suave);
    }
    .abas-mobile button.ativo {
      background: rgba(255, 255, 255, 0.07);
      color: var(--texto);
    }
    .upgrades {
      display: none;
      max-height: none;
      flex: 1;
      border: none;
    }
    .loja.aba-upgrades .upgrades {
      display: flex;
    }
    .loja.aba-upgrades .itens {
      display: none;
    }
    header {
      padding: 8px 12px 6px;
    }
    .dica {
      display: none;
    }
  }
</style>
