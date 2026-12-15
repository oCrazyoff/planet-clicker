<script lang="ts">
  import { ARTES } from './icones-dados';
  import Icone from './Icone.svelte';

  interface Props {
    /** Id do item/upgrade: usa public/arte/<id>.webp se existir. */
    id: string;
    /** Ícone vetorial usado quando não há ilustração. */
    icone: string;
    tamanho?: string;
    cor?: string;
    silhueta?: boolean;
  }
  let { id, icone, tamanho = '1em', cor, silhueta = false }: Props = $props();
</script>

{#if ARTES.has(id)}
  <img class="arte" class:silhueta src="arte/{id}.webp" alt="" width={tamanho} height={tamanho} draggable="false" />
{:else}
  <Icone n={icone} {tamanho} {cor} />
{/if}

<style>
  .arte {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: inherit;
    user-select: none;
  }
  .silhueta {
    filter: brightness(0) drop-shadow(0 0 1px rgba(120, 150, 255, 0.6));
  }
</style>
