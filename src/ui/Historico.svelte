<script lang="ts">
  import { NOVIDADES } from '../data/novidades';
  import ItensNovidade from './ItensNovidade.svelte';

  let { aoVoltar }: { aoVoltar: () => void } = $props();

  // a mais nova já vem aberta; as outras abrem com um toque
  let abertas = $state<Record<string, boolean>>({ [NOVIDADES[0].versao]: true });

  function data(iso: string) {
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }
</script>

<p class="intro">Todas as atualizações do jogo, da mais nova para a mais antiga. Toque numa versão para ver o que ela trouxe.</p>

<div class="lista">
  {#each NOVIDADES as n, i (n.versao)}
    {@const aberta = !!abertas[n.versao]}
    <section class:aberta>
      <button class="cabeca" aria-expanded={aberta} onclick={() => (abertas[n.versao] = !aberta)}>
        <span class="linha">
          <span class="versao num">v{n.versao}</span>
          {#if i === 0}<span class="atual">Atual</span>{/if}
          <span class="data">{data(n.data)}</span>
          <span class="seta" aria-hidden="true"></span>
        </span>
        <span class="resumo">{n.resumo}</span>
      </button>
      {#if aberta}
        <div class="corpo"><ItensNovidade itens={n.itens} /></div>
      {/if}
    </section>
  {/each}
</div>

<div class="botoes"><button class="btn" onclick={aoVoltar}>Voltar às Opções</button></div>

<style>
  .intro {
    font-size: 13px;
    line-height: 1.4;
    color: var(--texto-fraco);
    margin-bottom: 12px;
  }
  .lista {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 14px;
  }
  section {
    border: 1px solid var(--borda);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.03);
  }
  section.aberta {
    background: rgba(255, 255, 255, 0.06);
  }
  .cabeca {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 100%;
    padding: 10px 12px;
    text-align: left;
    color: inherit;
    font: inherit;
    cursor: pointer;
    min-height: 44px;
  }
  .linha {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .versao {
    font-weight: 800;
    color: var(--destaque);
  }
  .atual {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 1px 6px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--destaque) 25%, transparent);
    color: var(--texto);
  }
  .data {
    font-size: 12px;
    color: var(--texto-fraco);
  }
  .seta {
    margin-left: auto;
    align-self: center;
    width: 8px;
    height: 8px;
    border-right: 2px solid var(--texto-fraco);
    border-bottom: 2px solid var(--texto-fraco);
    transform: rotate(45deg) translate(-2px, -2px);
    transition: transform 0.2s;
  }
  .aberta .seta {
    transform: rotate(225deg) translate(-2px, -2px);
  }
  .resumo {
    font-size: 13.5px;
    line-height: 1.4;
    color: var(--texto);
  }
  .corpo {
    padding: 2px 12px 12px;
  }
  .botoes {
    display: flex;
    justify-content: flex-end;
  }
</style>
