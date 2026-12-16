<script lang="ts">
  import type { Atualizacao } from '../data/novidades';
  import ItensNovidade from './ItensNovidade.svelte';

  let { lista, aoFechar }: { lista: Atualizacao[]; aoFechar: () => void } = $props();

  function data(iso: string) {
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }
</script>

{#each lista as n (n.versao)}
  <section>
    <header>
      <span class="versao num">v{n.versao}</span>
      <span class="data">{data(n.data)}</span>
    </header>
    <p class="resumo">{n.resumo}</p>
    <ItensNovidade itens={n.itens} />
  </section>
{/each}
<div class="botoes"><button class="btn primario" onclick={aoFechar}>Bora jogar!</button></div>

<style>
  section {
    margin-bottom: 16px;
  }
  header {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 6px;
  }
  .versao {
    font-weight: 800;
    color: var(--destaque);
  }
  .data {
    font-size: 12px;
    color: var(--texto-fraco);
  }
  .resumo {
    font-size: 14px;
    line-height: 1.45;
    color: var(--texto);
    margin-bottom: 10px;
  }
  .botoes {
    display: flex;
    justify-content: flex-end;
  }
</style>
