<script lang="ts">
  import { jogo } from '../app';
  import { ui } from './ui.svelte';
  import { fmt } from '../core/formatar';
  import { PLANETAS } from '../data/planetas';
  import { custoPlaneta, planetaLiberadoAte } from '../core/economia';
  import { sons } from '../audio/sons';
  import Icone from './Icone.svelte';

  const v = $derived.by(() => {
    ui.t;
    const e = jogo.estado;
    const prox = jogo.proximoPlaneta();
    return {
      atual: e.planeta,
      energia: e.energia,
      energiaRun: e.energiaRun,
      prox,
      conhecido: (i: number) => i <= Math.max(e.planeta + 1, e.planetaMaxVida),
      limite: planetaLiberadoAte(e),
    };
  });

  function viajar() {
    if (jogo.viajar()) {
      ui.modal = null;
      ui.t++;
    } else sons.tocar('erro');
  }
</script>

<p class="intro">
  Gere energia para <b>descobrir</b> o próximo planeta e depois pague a viagem. Cada planeta dá
  <b>+25% de produção</b> e um bônus próprio, que vale até o próximo Colapso.
</p>

<ol class="rota">
  {#each PLANETAS as p (p.indice)}
    {@const visitado = p.indice < v.atual}
    {@const atual = p.indice === v.atual}
    {@const proximo = p.indice === v.atual + 1}
    {@const conhecido = v.conhecido(p.indice)}
    <li class:visitado class:atual class:proximo class:oculto={!conhecido} style:--cor={p.corDestaque}>
      <div class="bolinha num">
        {#if visitado}<Icone n="check-mark" />{:else}{p.indice}{/if}
      </div>
      <div class="info">
        <div class="nome">
          <b class="titulo">{conhecido ? p.nome : '???'}</b>
          {#if atual}<span class="tag">você está aqui</span>{/if}
        </div>
        {#if conhecido}
          <p class="tema">{p.tema}</p>
          <p class="bonus"><Icone n="sparkles" /> {p.bonus}</p>
          {#if p.indice > 1}<p class="novidade">{p.novidade}</p>{/if}
        {:else}
          <p class="tema">Um planeta ainda não descoberto.</p>
        {/if}

        {#if proximo}
          {#if p.indice > v.limite}
            <p class="aviso"><Icone n="padlock" /> Precisa do nó <b>Horizonte de Eventos</b> na árvore do Horizonte.</p>
          {:else if v.prox.situacao === 'longe'}
            <p class="aviso">
              <Icone n="padlock" /> Para descobrir: gere <b class="num">{fmt(p.energiaNecessaria)}</b> nesta run
              (<span class="num">{fmt(v.energiaRun)}</span> até agora).
            </p>
          {:else}
            <button class="btn primario viajar" disabled={v.energia < v.prox.custo} onclick={viajar}>
              <Icone n="p-viajar" /> Viajar por <span class="num">{fmt(custoPlaneta(p))}</span>
              <Icone n="power-lightning" />
            </button>
            {#if v.energia < v.prox.custo}
              <p class="falta num">Faltam {fmt(v.prox.custo - v.energia)} de energia</p>
            {/if}
          {/if}
        {/if}
      </div>
    </li>
  {/each}
</ol>

<style>
  .intro {
    font-size: 13px;
    color: var(--texto-suave);
    line-height: 1.5;
    margin-bottom: 14px;
  }
  .intro b {
    color: var(--texto);
  }
  .rota {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0;
    position: relative;
  }
  li {
    display: flex;
    gap: 14px;
    position: relative;
    padding-bottom: 16px;
  }
  li::before {
    content: '';
    position: absolute;
    left: 17px;
    top: 36px;
    bottom: 0;
    width: 2px;
    background: rgba(255, 255, 255, 0.08);
  }
  li:last-child::before {
    display: none;
  }
  li.visitado::before {
    background: var(--cor);
    opacity: 0.5;
  }
  .bolinha {
    width: 36px;
    height: 36px;
    flex-shrink: 0;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-weight: 900;
    font-size: 13px;
    border: 2px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.03);
    color: var(--texto-fraco);
  }
  .visitado .bolinha {
    background: color-mix(in srgb, var(--cor) 30%, transparent);
    border-color: var(--cor);
    color: var(--cor);
  }
  .atual .bolinha {
    background: var(--cor);
    border-color: var(--cor);
    color: #08101c;
    box-shadow: 0 0 18px var(--cor);
  }
  .proximo .bolinha {
    border-color: var(--cor);
    border-style: dashed;
    color: var(--cor);
  }
  .info {
    flex: 1;
    padding-top: 6px;
  }
  .nome {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .nome b {
    font-size: 15px;
    color: var(--cor);
  }
  .oculto .nome b {
    color: var(--texto-fraco);
  }
  .tag {
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    background: var(--cor);
    color: #08101c;
    padding: 1px 6px;
    border-radius: 5px;
    font-weight: 700;
  }
  .tema {
    font-size: 12.5px;
    color: var(--texto-suave);
    margin-top: 2px;
  }
  .bonus {
    font-size: 13px;
    margin-top: 5px;
    color: var(--texto);
  }
  .bonus :global(svg) {
    color: var(--dourado);
  }
  .novidade {
    font-size: 12px;
    color: var(--texto-fraco);
    margin-top: 2px;
  }
  .aviso {
    font-size: 12.5px;
    color: var(--dourado);
    margin-top: 8px;
  }
  .viajar {
    margin-top: 10px;
    --destaque: var(--cor);
  }
  .falta {
    font-size: 11.5px;
    color: var(--texto-fraco);
    margin-top: 4px;
  }
  .oculto {
    opacity: 0.55;
  }
</style>
