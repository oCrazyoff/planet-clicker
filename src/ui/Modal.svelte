<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icone from './Icone.svelte';

  interface Props {
    titulo: string;
    icone?: string;
    largura?: string;
    aoFechar?: () => void;
    children: Snippet;
  }
  let { titulo, icone, largura = '520px', aoFechar, children }: Props = $props();

  function tecla(e: KeyboardEvent) {
    if (e.key === 'Escape') aoFechar?.();
  }
</script>

<svelte:window onkeydown={tecla} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="fundo" onclick={aoFechar}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="caixa painel" style:max-width={largura} onclick={(e) => e.stopPropagation()} role="dialog" tabindex="-1" aria-label={titulo}>
    <header>
      <h2 class="titulo">{#if icone}<Icone n={icone} cor="var(--destaque)" />{/if} {titulo}</h2>
      {#if aoFechar}<button class="fechar" onclick={aoFechar} aria-label="Fechar"><Icone n="p-fechar" /></button>{/if}
    </header>
    <div class="conteudo">
      {@render children()}
    </div>
  </div>
</div>

<style>
  .fundo {
    position: fixed;
    inset: 0;
    background: rgba(3, 4, 10, 0.6);
    backdrop-filter: blur(4px);
    display: grid;
    place-items: center;
    z-index: 40;
    padding: 16px;
    animation: aparecer 0.2s ease;
  }
  .caixa {
    width: 100%;
    max-height: 86vh;
    display: flex;
    flex-direction: column;
    background: rgba(18, 22, 40, 0.95);
    animation: aparecer 0.25s ease;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px 8px;
  }
  h2 {
    font-size: 18px;
  }
  .fechar {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 50%;
    font-size: 13px;
    color: var(--texto-suave);
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid var(--borda);
    transition: background 0.15s, color 0.15s, transform 0.2s;
  }
  .fechar:hover {
    color: #fff;
    background: rgba(255, 90, 110, 0.25);
    border-color: rgba(255, 90, 110, 0.5);
    transform: rotate(90deg);
  }
  .conteudo {
    padding: 8px 20px 20px;
    overflow-y: auto;
  }
</style>
