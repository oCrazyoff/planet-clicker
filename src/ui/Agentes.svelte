<script lang="ts">
  import { jogo } from '../app';
  import { ui } from './ui.svelte';
  import { nivel } from '../core/estado';
  import { fmt, fmtTempo, fmtInteiro } from '../core/formatar';
  import { ITENS } from '../data/itens';
  import { ESPERA_GERENTE } from '../data/prestigio';
  import Arte from './Arte.svelte';
  import Icone from './Icone.svelte';

  const GASTOS = [
    { v: 0.1, nome: '10%' },
    { v: 0.25, nome: '25%' },
    { v: 0.5, nome: '50%' },
    { v: 1, nome: 'Tudo' },
  ];

  const v = $derived.by(() => {
    ui.t;
    const e = jogo.estado;
    const contratados = nivel(e, 'agentes');
    const lvGerente = nivel(e, 'gerente');
    const reserva = jogo.reservaPlaneta();
    return {
      reserva,
      planetaReserva: reserva > 0 ? jogo.proximoPlaneta().def?.nome : '',
      agentes: ITENS.map((item, i) => ({ item, cfg: e.agentes[item.id], livre: i < contratados, qtd: e.itens[item.id] })),
      contratados,
      lvGerente,
      gerente: e.gerente,
    };
  });

  function mudar(fn: () => void) {
    fn();
    jogo.marcarSujo();
    ui.t++;
  }

  function todos(ativo: boolean) {
    mudar(() => {
      for (const a of v.agentes) if (a.livre) a.cfg.ativo = ativo;
    });
  }

  const ritmoGerente = (lv: number) => (ESPERA_GERENTE[lv] === 0 ? 'assim que der' : `1 a cada ${fmtTempo(ESPERA_GERENTE[lv])}`);
</script>

<p class="intro">
  Agentes Cósmicos compram itens sozinhos. Cada um cuida de um item; ligue, desligue e diga até onde ele pode gastar.
  Contrate mais no Horizonte (ramo <b>Facilitadores</b>).
</p>

{#if v.reserva > 0 && (v.contratados > 0 || v.lvGerente > 0)}
  <p class="reserva">
    <Icone n="p-viajar" cor="#ffd166" />
    <span>Guardando <b>{fmt(v.reserva)}</b> de energia para a viagem a <b>{v.planetaReserva}</b>. Eles só gastam o que passar disso.</span>
  </p>
{/if}

<div class="topo">
  <h3>Agentes <span class="num">{v.contratados}/10</span></h3>
  {#if v.contratados > 0}
    <div class="acoes">
      <button class="btn" onclick={() => todos(true)}>Ligar todos</button>
      <button class="btn" onclick={() => todos(false)}>Desligar todos</button>
    </div>
  {/if}
</div>

<div class="lista">
  {#each v.agentes as a (a.item.id)}
    <div class="agente" class:livre={a.livre} class:desligado={a.livre && !a.cfg.ativo}>
      <div class="ic" class:clique={a.item.tipo === 'clique'}>
        <Arte id={a.item.id} icone={a.item.icone} silhueta={!a.livre} />
      </div>
      <div class="nome">
        <b>{a.livre ? a.item.nome : 'Agente não contratado'}</b>
        <small>{a.livre ? `você tem ${fmtInteiro(a.qtd)}` : 'Contrate no Horizonte'}</small>
      </div>
      {#if a.livre}
        <label class="campo" title="Para de comprar quando chegar nessa quantidade (0 = sem limite)">
          <span>Até</span>
          <input
            type="number"
            min="0"
            step="10"
            value={a.cfg.meta}
            onchange={(ev) => mudar(() => (a.cfg.meta = Math.max(0, Math.floor(Number((ev.currentTarget as HTMLInputElement).value) || 0))))}
          />
        </label>
        <label class="campo" title="Quanto da sua energia ele pode gastar em cada compra">
          <span>Gasta</span>
          <select value={a.cfg.gasto} onchange={(ev) => mudar(() => (a.cfg.gasto = Number((ev.currentTarget as HTMLSelectElement).value)))}>
            {#each GASTOS as g}<option value={g.v}>{g.nome}</option>{/each}
          </select>
        </label>
        <button
          class="chave"
          class:on={a.cfg.ativo}
          role="switch"
          aria-checked={a.cfg.ativo}
          aria-label="Ligar agente de {a.item.nome}"
          onclick={() => mudar(() => (a.cfg.ativo = !a.cfg.ativo))}
        ><span></span></button>
      {:else}
        <Icone n="padlock" cor="var(--texto-fraco)" />
      {/if}
    </div>
  {/each}
</div>

<div class="topo">
  <h3>Gerente de Upgrades</h3>
</div>
{#if v.lvGerente > 0}
  <div class="agente livre gerente" class:desligado={!v.gerente.ativo}>
    <div class="ic"><Icone n="gears" tamanho="28px" cor="#ff9f43" /></div>
    <div class="nome">
      <b>Compra {ritmoGerente(v.lvGerente)}</b>
      <small>
        {#if !v.gerente.ativo}desligado
        {:else if v.gerente.espera > 0}próximo upgrade em {fmtTempo(v.gerente.espera)}
        {:else}esperando um upgrade que caiba no orçamento{/if}
      </small>
    </div>
    <label class="campo" title="Quanto da sua energia ele pode gastar em cada upgrade">
      <span>Gasta</span>
      <select value={v.gerente.gasto} onchange={(ev) => mudar(() => (v.gerente.gasto = Number((ev.currentTarget as HTMLSelectElement).value)))}>
        {#each GASTOS as g}<option value={g.v}>{g.nome}</option>{/each}
      </select>
    </label>
    <button
      class="chave"
      class:on={v.gerente.ativo}
      role="switch"
      aria-checked={v.gerente.ativo}
      aria-label="Ligar Gerente de Upgrades"
      onclick={() => mudar(() => (v.gerente.ativo = !v.gerente.ativo))}
    ><span></span></button>
  </div>
{:else}
  <p class="intro">Ainda não contratado. Fica depois dos Agentes no ramo Facilitadores do Horizonte.</p>
{/if}

<style>
  .intro {
    font-size: 13px;
    color: var(--texto-suave);
    line-height: 1.45;
    margin-bottom: 12px;
  }
  .reserva {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 13px;
    line-height: 1.4;
    color: var(--texto-suave);
    background: rgba(255, 209, 102, 0.1);
    border: 1px solid rgba(255, 209, 102, 0.35);
    border-radius: 10px;
    padding: 8px 10px;
    margin-bottom: 12px;
  }
  .reserva b {
    color: #ffd166;
  }
  .topo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 14px 0 8px;
  }
  h3 {
    font-size: 13px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--texto-suave);
  }
  .acoes {
    display: flex;
    gap: 6px;
  }
  .acoes .btn {
    font-size: 12px;
    padding: 6px 10px;
  }
  .lista {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .agente {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid var(--borda);
    opacity: 0.5;
  }
  .agente.livre {
    opacity: 1;
    border-color: rgba(255, 159, 67, 0.35);
  }
  .agente.desligado {
    opacity: 0.6;
    border-color: var(--borda);
  }
  .ic {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    padding: 3px;
    border-radius: 10px;
    background: linear-gradient(135deg, rgba(93, 232, 143, 0.15), rgba(93, 232, 143, 0.04));
    border: 1px solid rgba(93, 232, 143, 0.3);
  }
  .ic.clique {
    background: linear-gradient(135deg, rgba(255, 159, 67, 0.18), rgba(255, 159, 67, 0.04));
    border-color: rgba(255, 159, 67, 0.35);
  }
  .nome {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .nome b {
    font-size: 13.5px;
  }
  .nome small {
    font-size: 11.5px;
    color: var(--texto-fraco);
  }
  .campo {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 10.5px;
    color: var(--texto-fraco);
  }
  .campo input,
  .campo select {
    width: 68px;
    padding: 4px 6px;
    border-radius: 7px;
    background: rgba(0, 0, 0, 0.35);
    border: 1px solid var(--borda);
    color: var(--texto);
    font: inherit;
    font-size: 12.5px;
  }
  .chave {
    width: 40px;
    height: 22px;
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.14);
    position: relative;
    flex-shrink: 0;
    transition: background 0.2s;
  }
  .chave span {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.2s;
  }
  .chave.on {
    background: #ff9f43;
  }
  .chave.on span {
    transform: translateX(18px);
  }
  @media (max-width: 520px) {
    .agente.livre {
      flex-wrap: wrap;
    }
    .agente.livre .nome {
      flex-basis: calc(100% - 60px);
    }
  }
</style>
