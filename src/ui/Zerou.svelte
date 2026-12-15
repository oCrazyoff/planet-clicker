<script lang="ts">
  import { jogo, recomecarDoZero } from '../app';
  import { fmt, fmtInteiro } from '../core/formatar';
  import { CONQUISTAS } from '../data/conquistas';
  import { UPGRADES } from '../data/upgrades';
  import { toast } from './ui.svelte';
  import Icone from './Icone.svelte';

  interface Props {
    aoContinuar: () => void;
  }
  let { aoContinuar }: Props = $props();

  const e = jogo.estado;
  const tempo = e.zeradoEm ?? e.stats.tempoJogado;
  const recorde = e.recordes.melhorTempo;
  const novoRecorde = !e.usouDebug && recorde !== null && recorde === tempo;
  let confirmar = $state(false);

  /** Tempo exato, do jeito que speedrunner gosta: 3h 07m 42s. */
  function tempoExato(s: number): string {
    const t = Math.floor(s);
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const seg = t % 60;
    const dd = (n: number) => String(n).padStart(2, '0');
    return h > 0 ? `${h}h ${dd(m)}m ${dd(seg)}s` : `${m}m ${dd(seg)}s`;
  }

  const itensTotal = Object.values(e.itens).reduce((a, b) => a + b, 0);
  const stats: [string, string, string][] = [
    ['click', 'Cliques', fmtInteiro(e.stats.cliquesVida)],
    ['bullseye', 'Críticos', fmtInteiro(e.stats.criticosVida)],
    ['ufo', 'OVNIs capturados', fmtInteiro(e.stats.ovnis)],
    ['eclipse', 'Colapsos', fmtInteiro(e.colapsos)],
    ['power-lightning', 'Energia gerada', fmt(e.energiaVida)],
    ['crystal-ball', 'Matéria Escura', fmt(e.materiaEscuraVida, 0)],
    ['gears', 'Itens agora', fmtInteiro(itensTotal)],
    ['upgrade', 'Upgrades', `${e.upgrades.length}/${UPGRADES.length}`],
    ['trophy', 'Conquistas', `${e.conquistas.length}/${CONQUISTAS.length}`],
  ];

  async function copiar() {
    const texto = `Zerei o Planet Clicker em ${tempoExato(tempo)}${e.usouDebug ? ' (com debug)' : ''}! ${fmtInteiro(e.stats.cliquesVida)} cliques, ${fmtInteiro(e.colapsos)} colapsos.`;
    try {
      await navigator.clipboard.writeText(texto);
      toast({ icone: 'check-mark', titulo: 'Copiado', texto: 'Cole onde quiser para mostrar seu tempo.' });
    } catch {
      toast({ icone: 'cancel', titulo: 'Não deu para copiar', texto });
    }
  }
</script>

<div class="zerou">
  <div class="conteudo">
    <Icone n="laurel-crown" tamanho="64px" cor="#ffc857" />
    <h1 class="titulo">Você zerou o Planet Clicker!</h1>
    <p class="sub">100% das conquistas. Não sobrou nada na galáxia que você não tenha feito.</p>
    <p class="obrigado">Obrigado por jogar!</p>

    <div class="tempo">
      <span class="rotulo">Tempo para zerar</span>
      <span class="valor num">{tempoExato(tempo)}</span>
      {#if novoRecorde}
        <span class="selo">Novo recorde!</span>
      {:else if e.usouDebug}
        <span class="nota">Partida com o modo debug: não conta como recorde.</span>
      {:else if recorde !== null}
        <span class="nota">Seu recorde: {tempoExato(recorde)}</span>
      {/if}
      {#if e.recordes.zerados > 1}<span class="nota">Você já zerou {e.recordes.zerados} vezes.</span>{/if}
    </div>

    <div class="stats">
      {#each stats as [ic, nome, valor]}
        <div class="stat">
          <Icone n={ic} cor="var(--destaque)" />
          <span class="nome">{nome}</span>
          <b class="num">{valor}</b>
        </div>
      {/each}
    </div>

    <div class="botoes">
      <button class="btn primario" onclick={aoContinuar}>Continuar jogando</button>
      {#if !confirmar}
        <button class="btn" onclick={() => (confirmar = true)}>Começar do zero</button>
      {:else}
        <button class="btn perigo" onclick={recomecarDoZero}>Apagar tudo e recomeçar</button>
      {/if}
      <button class="btn" onclick={copiar}><Icone n="stopwatch" /> Copiar meu tempo</button>
    </div>
    {#if confirmar}
      <p class="aviso">Começa uma partida nova, sem itens, planetas nem melhorias de prestígio. Só seus recordes e opções ficam.</p>
    {/if}
  </div>
</div>

<style>
  .zerou {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: grid;
    place-items: center;
    overflow-y: auto;
    padding: 24px 14px;
    background:
      radial-gradient(circle at 50% 30%, rgba(255, 200, 87, 0.22), transparent 55%),
      radial-gradient(circle at 50% 120%, rgba(155, 93, 229, 0.35), transparent 60%),
      #05040c;
    animation: entrar 1.6s ease both;
  }
  @keyframes entrar {
    from {
      background-color: #fff;
      opacity: 0;
    }
  }
  .conteudo {
    width: min(720px, 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    animation: subir 1s ease 0.6s both;
  }
  @keyframes subir {
    from {
      opacity: 0;
      transform: translateY(24px);
    }
  }
  h1 {
    margin-top: 10px;
    font-size: clamp(26px, 5vw, 44px);
    font-weight: 900;
    background: linear-gradient(90deg, #fff3c4, #ffc857, #ff9f43);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .sub {
    margin-top: 8px;
    color: var(--texto-suave);
    font-size: 15px;
  }
  .obrigado {
    margin-top: 4px;
    font-size: 17px;
    font-weight: 700;
    color: var(--texto);
  }
  .tempo {
    margin: 22px 0 18px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 16px 28px;
    border-radius: 16px;
    background: rgba(255, 200, 87, 0.08);
    border: 1px solid rgba(255, 200, 87, 0.4);
  }
  .tempo .rotulo {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.2em;
    color: var(--texto-suave);
  }
  .tempo .valor {
    font-size: clamp(30px, 6vw, 46px);
    font-weight: 900;
    color: #ffc857;
    text-shadow: 0 0 24px rgba(255, 200, 87, 0.5);
  }
  .selo {
    font-size: 12px;
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: #1a0c00;
    background: #ffc857;
    padding: 2px 10px;
    border-radius: 8px;
  }
  .nota {
    font-size: 12.5px;
    color: var(--texto-fraco);
  }
  .stats {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 10px 6px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--borda);
    font-size: 18px;
  }
  .stat .nome {
    font-size: 11.5px;
    color: var(--texto-suave);
  }
  .stat b {
    font-size: 16px;
  }
  .botoes {
    margin-top: 22px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .aviso {
    margin-top: 10px;
    font-size: 13px;
    color: var(--dourado);
    max-width: 460px;
  }
  @media (max-width: 520px) {
    .stats {
      grid-template-columns: repeat(2, 1fr);
    }
  }
</style>
