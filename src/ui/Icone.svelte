<script lang="ts">
  import { ICONES } from './icones-dados';

  interface Props {
    /** Nome do ícone no game-icons.net. */
    n: string;
    tamanho?: string;
    cor?: string;
  }
  let { n, tamanho = '1em', cor = 'currentColor' }: Props = $props();
</script>

<svg
  class="icone"
  viewBox="0 0 512 512"
  width={tamanho}
  height={tamanho}
  style:color={cor}
  aria-hidden="true"
>
  {@html ICONES[n] ?? ''}
</svg>

<style>
  .icone {
    display: inline-block;
    vertical-align: -0.14em;
    flex-shrink: 0;
  }
</style>
