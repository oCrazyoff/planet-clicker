<script lang="ts">
  import Icone from './Icone.svelte';
  import { jogo } from '../app';
  import { ui } from './ui.svelte';
  import { CONQUISTAS } from '../data/conquistas';
  import { nivel } from '../core/estado';

  const v = $derived.by(() => {
    ui.t;
    const feitas = new Set(jogo.estado.conquistas);
    const por = nivel(jogo.estado, 'colecionador') > 0 ? 2 : 1;
    return { feitas, total: feitas.size, bonus: feitas.size * por };
  });
</script>

<p class="resumo">
  <b class="num">{v.total}/{CONQUISTAS.length}</b> conquistas · cada uma dá produção extra. Bônus atual:
  <b class="num verde">+{v.bonus}%</b>
</p>
<div class="grade">
  {#each CONQUISTAS as c (c.id)}
    <div class="c" class:feita={v.feitas.has(c.id)} title={c.descricao}>
      <span class="ic"><Icone n={c.icone} /></span>
      <div>
        <b>{c.nome}</b>
        <small>{c.descricao}</small>
      </div>
    </div>
  {/each}
</div>

<style>
  .resumo {
    font-size: 13px;
    color: var(--texto-suave);
    margin-bottom: 14px;
  }
  .verde {
    color: var(--verde);
  }
  .grade {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 8px;
  }
  .c {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 9px 10px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid var(--borda);
    opacity: 0.45;
  }
  .c .ic {
    font-size: 22px;
    filter: grayscale(1);
  }
  .c.feita {
    opacity: 1;
    border-color: rgba(255, 200, 87, 0.45);
    background: rgba(255, 200, 87, 0.07);
  }
  .c.feita .ic {
    filter: none;
  }
  b {
    font-size: 13px;
    display: block;
  }
  small {
    font-size: 11.5px;
    color: var(--texto-suave);
  }
</style>
