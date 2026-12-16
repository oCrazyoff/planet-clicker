<script lang="ts">
  import { EFEITOS_AURORA } from '../data/aurora';
  import { jogo, salvarAgora } from '../app';
  import { ui, toast } from './ui.svelte';
  import { fmt } from '../core/formatar';
  import { ITENS } from '../data/itens';
  import { upgradesDisponiveis } from '../core/economia';
  import { UPGRADES } from '../data/upgrades';
  import { CONQUISTAS } from '../data/conquistas';
  import type { ItemId } from '../core/tipos';
  import Icone from './Icone.svelte';

  const ENERGIAS = [1e3, 1e6, 1e9, 1e12, 1e15, 1e18, 1e21];
  const MATERIAS = [10, 100, 1000, 10000];
  const VELOCIDADES = [1, 10, 100, 1000];

  // abrir o debug tira a partida do ranking de tempo para zerar
  jogo.estado.usouDebug = true;

  /** Libera todas as conquistas (dispara o final do jogo se ainda não zerou). */
  function todasConquistas() {
    const e = jogo.estado;
    for (const c of CONQUISTAS) if (!e.conquistas.includes(c.id)) e.conquistas.push(c.id);
    jogo.marcarSujo();
    ui.modal = null;
    jogo.checarConquistas();
    if (e.zeradoEm !== null) toast({ icone: 'trophy', titulo: 'Conquistas liberadas', texto: `${CONQUISTAS.length} de ${CONQUISTAS.length}.` });
    ui.t++;
  }

  /** Permite ver o final de novo. */
  function reverFinal() {
    jogo.estado.zeradoEm = null;
    todasConquistas();
  }

  const v = $derived.by(() => {
    ui.t;
    return { energia: jogo.estado.energia, me: jogo.estado.materiaEscura, velocidade: jogo.velocidade, itens: { ...jogo.estado.itens } };
  });

  function energia(n: number) {
    const e = jogo.estado;
    e.energia += n;
    e.energiaRun += n;
    e.energiaVida += n;
    ui.t++;
  }

  function multiplicarEnergia() {
    energia(Math.max(1000, jogo.estado.energia * 9));
  }

  function itens(id: ItemId | 'todos', n: number) {
    const ids = id === 'todos' ? ITENS.map((i) => i.id) : [id];
    for (const i of ids) {
      jogo.estado.itens[i] = Math.max(0, jogo.estado.itens[i] + n);
      if (!jogo.estado.itensVistos.includes(i)) jogo.estado.itensVistos.push(i);
    }
    jogo.marcarSujo();
    jogo.eventos.emit('compraItem', { item: ids[0], qtd: n, total: jogo.estado.itens[ids[0]] });
    ui.t++;
  }

  function materia(n: number) {
    jogo.estado.materiaEscura += n;
    jogo.estado.materiaEscuraVida += n;
    jogo.marcarSujo();
    ui.t++;
  }

  function proximoPlaneta() {
    const prox = jogo.proximoPlaneta();
    if (!prox.def) return toast({ icone: 'star-formation', titulo: 'Debug', texto: 'Você já está no último planeta.' });
    if (prox.situacao === 'bloqueado-horizonte') {
      jogo.estado.prestigio.horizonte = 1;
      jogo.marcarSujo();
    }
    const falta = Math.max(0, prox.def.energiaNecessaria - jogo.estado.energiaRun);
    energia(falta + jogo.proximoPlaneta().custo);
    jogo.viajar();
    ui.t++;
  }

  function upgradesGratis(todos: boolean) {
    const lista = todos ? UPGRADES.filter((u) => !jogo.estado.upgrades.includes(u.id)) : upgradesDisponiveis(jogo.estado);
    for (const u of lista) {
      jogo.estado.upgrades.push(u.id);
      jogo.eventos.emit('compraUpgrade', { id: u.id });
    }
    jogo.marcarSujo();
    ui.t++;
  }

  function velocidade(n: number) {
    jogo.velocidade = n;
    ui.t++;
  }

  function ovni(frota: boolean) {
    if (jogo.ovniAtivo) return;
    jogo.ovniAtivo = true;
    jogo.eventos.emit('ovni', { frota });
    ui.modal = null;
  }

  function aurora() {
    ui.modal = null;
    setTimeout(() => jogo.iniciarAurora(), 100);
  }

  function chuva() {
    ui.modal = null;
    // espera o modal fechar para a chuva não ser cancelada
    setTimeout(() => jogo.iniciarChuva(), 100);
  }

  function constelacao() {
    ui.modal = null;
    setTimeout(() => jogo.iniciarConstelacao(), 100);
  }

  function desligar() {
    jogo.estado.opcoes.debug = false;
    jogo.velocidade = 1;
    salvarAgora();
    ui.modal = null;
  }
</script>

<div class="topo">
  <span><Icone n="power-lightning" /> <b class="num">{fmt(v.energia)}</b></span>
  <span><Icone n="eclipse" /> <b class="num">{fmt(v.me, 0)}</b></span>
  <span><Icone n="sands-of-time" /> <b class="num">×{v.velocidade}</b></span>
</div>

<section>
  <h3>Energia</h3>
  <div class="botoes">
    {#each ENERGIAS as n}
      <button class="btn" onclick={() => energia(n)}>+{fmt(n, 0)}</button>
    {/each}
    <button class="btn primario" onclick={multiplicarEnergia}>×10</button>
  </div>
</section>

<section>
  <h3>Itens</h3>
  <div class="itens">
    {#each ITENS as item (item.id)}
      <div class="item">
        <Icone n={item.icone} tamanho="20px" cor={item.tipo === 'clique' ? '#ff9f43' : '#5de88f'} />
        <span class="nome">{item.nome}</span>
        <span class="qtd num">{v.itens[item.id]}</span>
        <button class="mini" onclick={() => itens(item.id, 1)}>+1</button>
        <button class="mini" onclick={() => itens(item.id, 10)}>+10</button>
        <button class="mini" onclick={() => itens(item.id, 100)}>+100</button>
      </div>
    {/each}
  </div>
  <div class="botoes">
    <button class="btn" onclick={() => itens('todos', 10)}>+10 de todos</button>
    <button class="btn" onclick={() => itens('todos', 50)}>+50 de todos</button>
  </div>
</section>

<section>
  <h3>Progresso</h3>
  <div class="botoes">
    <button class="btn" onclick={proximoPlaneta}><Icone n="rocket-flight" /> Ir ao próximo planeta</button>
    <button class="btn" onclick={() => upgradesGratis(false)}><Icone n="upgrade" /> Upgrades disponíveis grátis</button>
    <button class="btn" onclick={() => upgradesGratis(true)}>Todos os 62 upgrades</button>
    <button class="btn" onclick={todasConquistas}><Icone n="trophy" /> Liberar todas as conquistas</button>
    <button class="btn" onclick={reverFinal}><Icone n="laurel-crown" /> Ver o final de novo</button>
  </div>
</section>

<section>
  <h3>Matéria Escura</h3>
  <div class="botoes">
    {#each MATERIAS as n}
      <button class="btn" onclick={() => materia(n)}>+{fmt(n, 0)}</button>
    {/each}
  </div>
</section>

<section>
  <h3>Tempo e eventos</h3>
  <div class="botoes">
    {#each VELOCIDADES as n}
      <button class="btn" class:primario={v.velocidade === n} onclick={() => velocidade(n)}>×{n}</button>
    {/each}
    <button class="btn" onclick={() => ovni(false)}><Icone n="ufo" /> OVNI</button>
    <button class="btn" onclick={() => ovni(true)}><Icone n="ufo" /> Frota</button>
    <button class="btn" onclick={chuva}><Icone n="meteor-impact" /> Chuva de meteoros</button>
    <button class="btn" onclick={constelacao}><Icone n="star-formation" /> Constelação</button>
    <button class="btn" onclick={aurora}><Icone n="sparkles" /> Aurora boreal</button>
    <select class="btn" bind:value={jogo.auroraForcada} title="Resultado da aurora ao absorver">
      <option value={null}>Aurora: sorteio</option>
      {#each EFEITOS_AURORA as ef (ef.id)}
        <option value={ef.id}>{ef.bom ? 'Boa' : 'Ruim'}: {ef.nome}</option>
      {/each}
    </select>
  </div>
</section>

<div class="botoes fim">
  <button class="btn perigo" onclick={desligar}>Desligar modo debug</button>
</div>

<style>
  .topo {
    display: flex;
    gap: 18px;
    font-size: 14px;
    margin-bottom: 12px;
    color: var(--texto-suave);
  }
  .topo b {
    color: var(--texto);
  }
  section {
    margin-bottom: 16px;
  }
  h3 {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--texto-suave);
    margin-bottom: 8px;
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .botoes .btn {
    padding: 6px 10px;
    font-size: 13px;
  }
  .itens {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 14px;
    margin-bottom: 8px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
  }
  .nome {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .qtd {
    font-size: 12px;
    color: var(--texto-suave);
    min-width: 28px;
    text-align: right;
  }
  .mini {
    font-size: 11px;
    font-weight: 700;
    padding: 3px 6px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid var(--borda);
  }
  .mini:hover {
    background: rgba(255, 255, 255, 0.12);
  }
  .fim {
    justify-content: flex-end;
  }
  @media (max-width: 600px) {
    .itens {
      grid-template-columns: 1fr;
    }
  }
</style>
