<script lang="ts">
  import { jogo } from '../app';
  import { ui } from './ui.svelte';
  import { fmt } from '../core/formatar';
  import { NOS_PRESTIGIO, NO_POR_ID, RAMOS } from '../data/prestigio';
  import { custoNo, multMateriaGuardada, statusNo } from '../core/economia';
  import { nivel } from '../core/estado';
  import type { NoId } from '../core/tipos';
  import { sons } from '../audio/sons';
  import Icone from './Icone.svelte';

  interface Props {
    previa?: boolean;
    aoRenascer?: () => void;
    aoFechar?: () => void;
  }
  let { previa = false, aoRenascer, aoFechar }: Props = $props();

  let largura = $state(800);
  let altura = $state(600);
  let selecionado = $state<NoId>('nucleo');
  // altura do cartão de detalhe: no celular a Matéria Escura fica logo acima dele, sem ficar por baixo
  let alturaDetalhe = $state(0);
  // svelte-ignore state_referenced_locally
  const primeiraVez = !jogo.estado.horizonteVisto && !previa;

  // posição de cada nó num espaço virtual centrado em (0,0): ramos saindo do centro como raios.
  // A tela mostra esse espaço com arrastar e zoom (vista).
  const INICIO = 120;
  const PASSO = 82;
  const RAIO_ARVORE = 400;
  const posicoes = (() => {
    const mapa = {} as Record<NoId, { x: number; y: number; d: number; cor: string }>;
    mapa.nucleo = { x: 0, y: 0, d: 0, cor: '#c38bff' };
    for (const ramo of RAMOS) {
      const nos = NOS_PRESTIGIO.filter((n) => n.ramo === ramo.id);
      const ang = (ramo.angulo * Math.PI) / 180;
      nos.forEach((n, i) => {
        const r = INICIO + i * PASSO;
        const curva = i * 0.07;
        mapa[n.id] = { x: Math.cos(ang + curva) * r, y: Math.sin(ang + curva) * r, d: i + 1, cor: ramo.cor };
      });
    }
    return mapa;
  })();

  // ---------- arrastar e zoom ----------
  const ZOOM_MIN = 0.35;
  const ZOOM_MAX = 2.5;
  let vista = $state({ x: 0, y: 0, z: 1 });
  let mexeu = false;
  let arrastou = false;
  const ponteiros = new Map<number, { x: number; y: number }>();
  let pinca: { dist: number; z: number } | null = null;

  /** Área livre para a árvore (sem o título e os cartões de baixo). */
  function area() {
    const mobile = largura < 820;
    const topo = mobile ? 60 : 110;
    const base = altura - (mobile ? 300 : 190);
    return { cx: largura / 2, cy: (topo + base) / 2, w: largura - 20, h: Math.max(120, base - topo) };
  }

  function centralizar() {
    const a = area();
    const caber = Math.min(a.w, a.h) / (RAIO_ARVORE * 2);
    // no celular a árvore inteira fica pequena demais: começa aproximado no centro
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, largura < 820 ? Math.max(caber, 0.72) : caber));
    vista = { x: a.cx, y: a.cy, z };
  }

  $effect(() => {
    largura;
    altura;
    if (!mexeu) centralizar();
  });

  function zoomEm(px: number, py: number, fator: number) {
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, vista.z * fator));
    const wx = (px - vista.x) / vista.z;
    const wy = (py - vista.y) / vista.z;
    vista = { x: px - wx * z, y: py - wy * z, z };
    mexeu = true;
  }

  function aoRolar(ev: WheelEvent) {
    ev.preventDefault();
    zoomEm(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * 0.0015));
  }

  function aoApertar(ev: PointerEvent) {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    arrastou = false;
    pinca = null;
  }

  function aoMover(ev: PointerEvent) {
    const antes = ponteiros.get(ev.pointerId);
    if (!antes) return;
    const agora = { x: ev.clientX, y: ev.clientY };
    if (ponteiros.size === 1) {
      const dx = agora.x - antes.x;
      const dy = agora.y - antes.y;
      if (!arrastou && Math.hypot(dx, dy) < 4) return;
      arrastou = true;
      mexeu = true;
      vista = { ...vista, x: vista.x + dx, y: vista.y + dy };
      ponteiros.set(ev.pointerId, agora);
    } else if (ponteiros.size === 2) {
      ponteiros.set(ev.pointerId, agora);
      const [p1, p2] = [...ponteiros.values()];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      if (!pinca) pinca = { dist, z: vista.z };
      arrastou = true;
      zoomEm((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, (pinca.z * (dist / pinca.dist)) / vista.z);
    }
  }

  function aoSoltar(ev: PointerEvent) {
    ponteiros.delete(ev.pointerId);
    if (ponteiros.size < 2) pinca = null;
  }

  const v = $derived.by(() => {
    ui.t;
    const e = jogo.estado;
    return {
      me: e.materiaEscura,
      bonusGuardada: (multMateriaGuardada(e) - 1) * 100,
      nos: NOS_PRESTIGIO.map((n) => ({
        def: n,
        lv: nivel(e, n.id),
        status: statusNo(e, n.id),
        custo: custoNo(e, n.id),
      })),
    };
  });

  const sel = $derived(v.nos.find((n) => n.def.id === selecionado)!);

  function comprar(id: NoId) {
    if (previa) return;
    if (jogo.comprarNo(id)) ui.t++;
    else sons.tocar('erro');
  }

  function clicarNo(id: NoId) {
    if (arrastou) return;
    sons.tocar('menu');
    if (selecionado === id && !previa) comprar(id);
    selecionado = id;
  }
</script>

<svelte:window onpointermove={aoMover} onpointerup={aoSoltar} onpointercancel={aoSoltar} />
<div class="horizonte" class:previa bind:clientWidth={largura} bind:clientHeight={altura}>
  <div class="me-total" style:--det="{alturaDetalhe}px">
    <span class="num me"><Icone n="eclipse" /> {fmt(v.me, 0)}</span>
    <span class="rotulo">Matéria Escura</span>
  </div>
  <header>
    <h1 class="titulo">O Horizonte</h1>
    <p class="sub">{previa ? 'Uma espiada pelo outro lado. Só dá para comprar lá dentro, depois de um Colapso.' : 'Do outro lado do buraco negro, tudo o que você aprendeu permanece.'}</p>
    {#if !previa && ui.ganhoColapso > 0}
      <div class="ganho num">+{fmt(ui.ganhoColapso, 0)} deste colapso</div>
    {/if}
    <div class="guardada">Guardada, ela dá <b>+{fmt(v.bonusGuardada, 0)}%</b> de produção</div>
  </header>

  <div class="palco-arvore" onpointerdown={aoApertar} onwheel={aoRolar} role="application" aria-label="Árvore de melhorias: arraste para mover, role ou use dois dedos para dar zoom">
  <div class="mundo" style:transform="translate({vista.x}px, {vista.y}px) scale({vista.z})">
  <svg class="linhas" width="1" height="1">
    {#each v.nos as n (n.def.id)}
      {#if n.def.requer}
        {@const a = posicoes[n.def.requer]}
        {@const b = posicoes[n.def.id]}
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          class:acesa={n.lv > 0}
          class:pronta={n.status === 'disponivel'}
          style:--cor={b.cor}
          style:animation-delay={primeiraVez ? `${b.d * 0.25}s` : '0s'}
          class:entrada={primeiraVez}
        />
      {/if}
    {/each}
  </svg>

  {#each v.nos as n (n.def.id)}
    {@const p = posicoes[n.def.id]}
    <button
      class="no {n.status}"
      class:nucleo={n.def.id === 'nucleo'}
      class:sel={selecionado === n.def.id}
      class:entrada={primeiraVez}
      style:left="{p.x}px"
      style:top="{p.y}px"
      style:--cor={p.cor}
      style:animation-delay={primeiraVez ? `${p.d * 0.25}s` : '0s'}
      onclick={() => clicarNo(n.def.id)}
      aria-label={n.def.nome}
    >
      <span class="ic"><Icone n={n.def.icone} tamanho="24px" /></span>
      {#if n.def.niveisMax > 1}<span class="lv num">{n.lv}/{n.def.niveisMax}</span>{/if}
    </button>
  {/each}

  </div>
  </div>

  <div class="zoom">
    <button onclick={() => zoomEm(largura / 2, altura / 2, 1.25)} aria-label="Aproximar"><Icone n="p-mais" /></button>
    <button onclick={() => zoomEm(largura / 2, altura / 2, 0.8)} aria-label="Afastar"><Icone n="p-menos" /></button>
    <button onclick={() => { mexeu = false; centralizar(); }} aria-label="Centralizar"><Icone n="p-centralizar" /></button>
  </div>

  <div class="detalhe painel" style:--cor={posicoes[selecionado].cor} bind:offsetHeight={alturaDetalhe}>
    <span class="det-ic"><Icone n={sel.def.icone} cor="var(--cor)" /></span>
    <div class="det-texto">
      <div class="det-nome">
        <b>{sel.def.nome}</b>
        <span class="det-ramo">{RAMOS.find((r) => r.id === sel.def.ramo)?.nome ?? 'Centro'}</span>
        {#if sel.def.niveisMax > 1}<span class="det-lv num">nível {sel.lv}/{sel.def.niveisMax}</span>{/if}
      </div>
      <p>{sel.def.descricao}</p>
    </div>
    <div class="det-acao">
      {#if sel.status === 'bloqueado'}
        <p class="aviso">
          <Icone n="padlock" /> {sel.def.planetaMin && jogo.estado.planetaMaxVida < sel.def.planetaMin
            ? `Alcance o planeta ${sel.def.planetaMin} primeiro.`
            : `Precisa de ${NO_POR_ID[sel.def.requer!].nome}.`}
        </p>
      {:else if sel.status === 'comprado' || sel.status === 'max'}
        <p class="ok"><Icone n="check-mark" /> {sel.status === 'max' ? 'Nível máximo' : 'Adquirido'}</p>
      {:else if !previa}
        <button class="btn roxo" disabled={sel.status !== 'disponivel'} onclick={() => comprar(sel.def.id)}>
          Comprar · <span class="num">{fmt(sel.custo, 0)}</span> <Icone n="eclipse" />
        </button>
      {:else}
        <p class="custo num">Custo: {fmt(sel.custo, 0)} <Icone n="eclipse" /></p>
      {/if}
    </div>
  </div>

  <div class="acoes">
    {#if previa}
      <button class="btn" onclick={aoFechar}>Voltar</button>
    {:else}
      <button class="btn renascer" onclick={aoRenascer}><Icone n="sparkles" /> Renascer</button>
    {/if}
  </div>
</div>

<style>
  .horizonte {
    position: absolute;
    inset: 0;
    z-index: 20;
    overflow: hidden;
  }
  .horizonte.previa {
    background: radial-gradient(circle at 50% 50%, rgba(20, 6, 40, 0.75), rgba(3, 2, 8, 0.95));
    backdrop-filter: blur(6px);
    animation: aparecer 0.3s ease;
  }
  header {
    position: absolute;
    top: 18px;
    left: 50%;
    transform: translateX(-50%);
    text-align: center;
    z-index: 2;
    pointer-events: none;
    width: min(600px, 94%);
  }
  h1 {
    font-size: clamp(22px, 3vw, 34px);
    font-weight: 900;
    background: linear-gradient(90deg, #ffd9a0, #c38bff, #7fd3ff);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .sub {
    font-size: 13px;
    color: var(--texto-suave);
    margin-top: 4px;
  }
  .me-total {
    position: absolute;
    z-index: 4;
    top: 18px;
    left: 22px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .me-total .num {
    font-size: 26px;
    font-weight: 900;
    text-shadow: 0 0 20px rgba(155, 93, 229, 0.8);
  }
  .rotulo {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.2em;
    color: var(--texto-suave);
  }
  .ganho {
    color: var(--roxo-claro);
    font-size: 13px;
    margin-top: 6px;
    animation: aparecer 0.6s ease 0.6s both;
  }
  .guardada {
    font-size: 12px;
    color: var(--texto-fraco);
    margin-top: 4px;
  }
  .guardada b {
    color: var(--roxo-claro);
  }
  .palco-arvore {
    position: absolute;
    inset: 0;
    touch-action: none;
    cursor: grab;
    z-index: 1;
  }
  .palco-arvore:active {
    cursor: grabbing;
  }
  .mundo {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
    will-change: transform;
  }
  .linhas {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
    pointer-events: none;
  }
  .zoom {
    position: absolute;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 4;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .zoom button {
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    border-radius: 10px;
    font-size: 15px;
    color: var(--texto-suave);
    background: rgba(14, 10, 28, 0.85);
    border: 1px solid rgba(195, 139, 255, 0.3);
  }
  .zoom button:hover {
    color: #fff;
    border-color: rgba(195, 139, 255, 0.7);
  }
  line {
    stroke: rgba(255, 255, 255, 0.1);
    stroke-width: 2;
    stroke-dasharray: 4 5;
    transition: stroke 0.4s;
  }
  line.pronta {
    stroke: color-mix(in srgb, var(--cor) 45%, transparent);
  }
  line.acesa {
    stroke: var(--cor);
    stroke-dasharray: none;
    stroke-width: 2.5;
    filter: drop-shadow(0 0 4px var(--cor));
  }
  line.entrada {
    animation: aparecer-linha 0.6s ease both;
  }
  @keyframes aparecer-linha {
    from {
      opacity: 0;
    }
  }
  .no {
    position: absolute;
    width: 52px;
    height: 52px;
    margin: -26px 0 0 -26px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 22px;
    background: rgba(12, 8, 24, 0.9);
    border: 2px solid rgba(255, 255, 255, 0.12);
    transition: transform 0.15s ease, border-color 0.3s, box-shadow 0.3s;
    z-index: 3;
  }
  @media (hover: hover) {
    .no:hover {
      transform: scale(1.12);
    }
  }
  .no.entrada {
    animation: nascer 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }
  @keyframes nascer {
    from {
      opacity: 0;
      transform: scale(0);
    }
  }
  .no.bloqueado {
    opacity: 0.35;
    filter: grayscale(1);
  }
  .no.caro {
    border-color: color-mix(in srgb, var(--cor) 30%, transparent);
  }
  .no.disponivel {
    border-color: var(--cor);
    box-shadow: 0 0 16px color-mix(in srgb, var(--cor) 60%, transparent);
    animation: pulso-no 1.8s ease-in-out infinite;
  }
  .no.comprado,
  .no.max {
    background: color-mix(in srgb, var(--cor) 35%, #0c0818);
    border-color: var(--cor);
    box-shadow: 0 0 22px color-mix(in srgb, var(--cor) 70%, transparent);
  }
  .no.nucleo {
    width: 66px;
    height: 66px;
    margin: -33px 0 0 -33px;
    font-size: 28px;
    background: #000;
    border-color: #ffb066;
    box-shadow: 0 0 30px rgba(255, 150, 60, 0.6), inset 0 0 14px rgba(255, 160, 80, 0.5);
  }
  .no.sel {
    outline: 2px solid white;
    outline-offset: 4px;
  }
  @keyframes pulso-no {
    0%,
    100% {
      box-shadow: 0 0 10px color-mix(in srgb, var(--cor) 40%, transparent);
    }
    50% {
      box-shadow: 0 0 24px color-mix(in srgb, var(--cor) 85%, transparent);
    }
  }
  .lv {
    position: absolute;
    bottom: -8px;
    font-size: 9.5px;
    font-weight: 900;
    background: #0c0818;
    border: 1px solid var(--cor);
    color: var(--cor);
    border-radius: 6px;
    padding: 0 4px;
  }
  .detalhe {
    position: absolute;
    left: 50%;
    bottom: 90px;
    transform: translateX(-50%);
    width: min(640px, calc(100% - 150px));
    padding: 14px 18px;
    z-index: 4;
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 16px;
    border-color: color-mix(in srgb, var(--cor) 50%, transparent);
    background: linear-gradient(135deg, color-mix(in srgb, var(--cor) 12%, rgba(14, 10, 28, 0.94)), rgba(14, 10, 28, 0.94));
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5), 0 0 24px color-mix(in srgb, var(--cor) 20%, transparent);
    animation: aparecer 0.2s ease;
  }
  .det-ic {
    width: 58px;
    height: 58px;
    display: grid;
    place-items: center;
    font-size: 30px;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.4);
    border: 2px solid var(--cor);
    box-shadow: 0 0 18px color-mix(in srgb, var(--cor) 45%, transparent);
  }
  .det-nome {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  .det-nome b {
    font-size: 17px;
    color: var(--cor);
  }
  .det-ramo {
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--texto-fraco);
  }
  .det-lv {
    font-size: 12px;
    color: var(--texto-suave);
  }
  .detalhe p {
    font-size: 13px;
    color: var(--texto-suave);
    margin-top: 4px;
    line-height: 1.45;
  }
  .det-acao {
    min-width: 170px;
    text-align: center;
  }
  .det-acao p {
    margin: 0;
    font-weight: 600;
  }
  .det-acao .btn {
    width: 100%;
    white-space: nowrap;
  }
  .aviso {
    color: var(--dourado) !important;
  }
  .ok {
    color: var(--verde) !important;
  }
  .custo {
    color: var(--roxo-claro) !important;
  }
  .acoes {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    bottom: 22px;
    z-index: 4;
  }
  .renascer {
    font-family: var(--fonte-titulo);
    font-size: 17px;
    padding: 14px 26px;
    color: #1a0c00;
    background: linear-gradient(135deg, #fff3c4, #ffc857 60%, #ff9f43);
    border: none;
    box-shadow: 0 0 30px rgba(255, 200, 87, 0.6);
  }
  @media (max-width: 820px) {
    .me-total {
      position: absolute;
      top: auto;
      /* logo acima do cartão de detalhe (que fica a 76px do chão) */
      bottom: calc(76px + var(--det) + 8px);
      left: 16px;
    }
    .detalhe {
      left: 10px;
      right: 10px;
      width: auto;
      bottom: 76px;
      transform: none;
      grid-template-columns: auto 1fr;
      gap: 10px 12px;
    }
    .det-ic {
      width: 44px;
      height: 44px;
      font-size: 22px;
    }
    .det-acao {
      grid-column: 1 / -1;
    }
    .zoom {
      top: 70px;
      right: 10px;
      transform: none;
    }
    .acoes {
      left: 10px;
      right: 10px;
      bottom: 12px;
      transform: none;
    }
    .acoes .btn {
      width: 100%;
    }
    header {
      top: 10px;
    }
    .sub {
      display: none;
    }
  }
</style>
