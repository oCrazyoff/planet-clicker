<script lang="ts">
  import type { Atualizacao, TipoNovidade } from '../data/novidades';

  let { lista, aoFechar }: { lista: Atualizacao[]; aoFechar: () => void } = $props();

  const ROTULO: Record<TipoNovidade, string> = { novo: 'Novo', melhoria: 'Melhoria', correcao: 'Correção' };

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
    <ul>
      {#each n.itens as item}
        <li><span class="tag {item.tipo}">{ROTULO[item.tipo]}</span><span>{item.texto}</span></li>
      {/each}
    </ul>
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
  ul {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 13px;
    line-height: 1.4;
    color: var(--texto-suave);
  }
  .tag {
    flex: none;
    width: 70px;
    text-align: center;
    padding: 1px 0;
    border-radius: 6px;
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    margin-top: 1px;
  }
  .tag.novo {
    background: color-mix(in srgb, var(--verde) 22%, transparent);
    color: var(--verde);
  }
  .tag.melhoria {
    background: rgba(79, 209, 255, 0.18);
    color: #4fd1ff;
  }
  .tag.correcao {
    background: rgba(255, 200, 87, 0.18);
    color: var(--dourado);
  }
  .botoes {
    display: flex;
    justify-content: flex-end;
  }
</style>
