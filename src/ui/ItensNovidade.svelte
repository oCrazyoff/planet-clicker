<script lang="ts">
  import type { Atualizacao, TipoNovidade } from '../data/novidades';

  let { itens }: { itens: Atualizacao['itens'] } = $props();

  const ROTULO: Record<TipoNovidade, string> = { novo: 'Novo', melhoria: 'Melhoria', correcao: 'Correção' };
</script>

<ul>
  {#each itens as item}
    <li><span class="tag {item.tipo}">{ROTULO[item.tipo]}</span><span>{item.texto}</span></li>
  {/each}
</ul>

<style>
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
</style>
