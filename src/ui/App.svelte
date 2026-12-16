<script lang="ts">
  import { onMount } from 'svelte';
  import { jogo, palco, aplicarOpcoes, iniciarLoop, salvarAgora, jogadorNovo } from '../app';
  import { ui, toast, mostrarBanner } from './ui.svelte';
  import { fmt, fmtTempo } from '../core/formatar';
  import { planetaDef } from '../data/planetas';
  import { CONQUISTAS } from '../data/conquistas';
  import { sons } from '../audio/sons';
  import { regrasOffline } from '../core/economia';
  import Hud from './Hud.svelte';
  import Loja from './Loja.svelte';
  import Horizonte from './Horizonte.svelte';
  import Modal from './Modal.svelte';
  import Conquistas from './Conquistas.svelte';
  import Estatisticas from './Estatisticas.svelte';
  import Opcoes from './Opcoes.svelte';
  import Noticias from './Noticias.svelte';
  import Mapa from './Mapa.svelte';
  import Debug from './Debug.svelte';
  import Agentes from './Agentes.svelte';
  import Zerou from './Zerou.svelte';
  import Novidades from './Novidades.svelte';
  import Historico from './Historico.svelte';
  import { NOVIDADES, VERSAO_ATUAL, novidadesDesde } from '../data/novidades';
  import { nivel } from '../core/estado';
  import Icone from './Icone.svelte';
  import { ITENS } from '../data/itens';
  import { concluir, noMaximo, precarregarImagens, progresso } from '../carregamento';
  import { EFEITO_AURORA_POR_ID, TEMPO_ESCOLHA_AURORA } from '../data/aurora';

  let host: HTMLDivElement;
  let pronto = $state(false);
  let perdaChuva = 0;
  let novidadesPendentes = $state(false);
  let listaNovidades = $state(NOVIDADES.slice(0, 1));

  // abre as novidades assim que não houver outra janela na frente (ex.: "bem-vindo de volta")
  $effect(() => {
    if (novidadesPendentes && ui.modal === null && !ui.animando && !ui.zerou) {
      novidadesPendentes = false;
      ui.modal = 'novidades';
      jogo.estado.versaoVista = VERSAO_ATUAL;
      salvarAgora();
    }
  });

  function fecharNovidades() {
    ui.modal = null;
    listaNovidades = NOVIDADES.slice(0, 1);
  }

  const v = $derived.by(() => {
    ui.t;
    const e = jogo.estado;
    return {
      noHorizonte: e.noHorizonte,
      colapsos: e.colapsos,
      cliques: e.stats.cliquesVida,
      ganho: jogo.ganhoColapso(),
      planeta: planetaDef(e.planeta),
      podePrevia: e.planetaMaxVida >= 5 || e.colapsos > 0,
      centro: pronto ? palco.centroTela() : null,
      debug: e.opcoes.debug,
      agentes: nivel(e, 'agentes') > 0 || nivel(e, 'gerente') > 0,
      meteoros: pronto && ui.chuva ? palco.meteorosRestantes() : 0,
      gaveta: pronto ? palco.alturaGaveta() : 0,
      auroraK: Math.max(0, Math.min(1, jogo.auroraRestante / TEMPO_ESCOLHA_AURORA)),
      // durante um evento (chuva, constelação, escolha da aurora) a interface some e libera a tela
      evento: ui.chuva || ui.aurora || (pronto && palco.constelacaoNaTela()),
    };
  });

  function aplicarCorPlaneta(indice: number) {
    const def = planetaDef(indice);
    const raiz = document.documentElement.style;
    raiz.setProperty('--destaque', def.corDestaque);
    raiz.setProperty('--fundo-planeta', def.corFundo);
  }

  onMount(() => {
    const desligar: Array<() => void> = [];
    (async () => {
      if (new URLSearchParams(location.search).has('debug')) jogo.estado.opcoes.debug = true;
      aplicarOpcoes();
      aplicarCorPlaneta(jogo.estado.planeta);
      const offline = jogo.aplicarOffline();
      progresso(35, 'Carregando fontes e ilustrações…');
      const imagens = ITENS.map((i) => `arte/${i.id}.webp`);
      await Promise.all([
        noMaximo(document.fonts?.ready ?? Promise.resolve(), 4000),
        noMaximo(precarregarImagens(imagens, (n) => progresso(35 + (n / imagens.length) * 35)), 6000),
      ]);
      progresso(75, 'Montando o planeta…');
      try {
        await palco.iniciar(host, jogo);
      } finally {
        concluir();
      }
      pronto = true;
      iniciarLoop(() => ui.t++);
      if (offline.ganho > 0 && offline.segundos > 60) {
        ui.offline = offline;
        ui.modal = 'offline';
      }
      // Novidades: quem já jogava vê uma vez o que mudou; jogador novo só marca a versão como vista
      if (jogadorNovo) jogo.estado.versaoVista = VERSAO_ATUAL;
      else if (novidadesDesde(jogo.estado.versaoVista).length) {
        listaNovidades = novidadesDesde(jogo.estado.versaoVista);
        novidadesPendentes = true;
      }
    })();

    const ev = jogo.eventos;
    desligar.push(
      ev.on('planeta', ({ indice }) => {
        aplicarCorPlaneta(indice);
        if (ui.animando) return;
        const def = planetaDef(indice);
        mostrarBanner({ titulo: def.nome, sub: `Planeta ${indice}`, texto: def.novidade, cor: def.corDestaque });
        salvarAgora();
      }),
      ev.on('conquista', ({ id }) => {
        const c = CONQUISTAS.find((x) => x.id === id);
        if (c) toast({ icone: c.icone, titulo: `Conquista: ${c.nome}`, texto: c.descricao, cor: 'var(--dourado)' });
      }),
      ev.on('ovniCapturado', ({ recompensa, pequeno }) => {
        if (pequeno) return;
        const texto =
          recompensa.tipo === 'energia'
            ? `Você ganhou ${fmt(recompensa.valor)} de energia.`
            : recompensa.tipo === 'producao'
              ? `Produção ×${recompensa.mult} por ${Math.round(recompensa.duracao)}s!`
              : `Cliques ×${recompensa.mult} por ${Math.round(recompensa.duracao)}s! Clique rápido!`;
        toast({ icone: 'ufo', titulo: 'OVNI capturado!', texto, cor: 'var(--verde)' });
      }),
      ev.on('constelacaoCompleta', ({ recompensa, nome }) => {
        const texto =
          recompensa.tipo === 'energia'
            ? `Você ganhou ${fmt(recompensa.valor)} de energia.`
            : recompensa.tipo === 'producao'
              ? `Produção ×${recompensa.mult} por ${Math.round(recompensa.duracao)}s!`
              : `Cliques ×${recompensa.mult} por ${Math.round(recompensa.duracao)}s! Clique rápido!`;
        toast({ icone: 'star-formation', titulo: `Constelação completa: ${nome}!`, texto, cor: 'var(--dourado)' });
      }),
      ev.on('chuva', () => {
        // o palco pode cancelar a chuva (aba escondida, animação): só avisa se ela começou mesmo
        queueMicrotask(() => {
          if (!jogo.chuvaAtiva) return;
          perdaChuva = 0;
          ui.chuva = true;
        });
      }),
      ev.on('meteoroAtingiu', ({ perda }) => (perdaChuva += perda)),
      ev.on('chuvaFim', ({ total, atingidos, bonus, cancelada }) => {
        ui.chuva = false;
        if (cancelada || total === 0) return;
        if (bonus > 0) {
          toast({ icone: 'shield', titulo: 'Defesa perfeita!', texto: `Nenhum meteoro passou. Bônus de ${fmt(bonus)} de energia.`, cor: 'var(--verde)' });
        } else {
          toast({
            icone: 'meteor-impact',
            titulo: 'A chuva passou',
            texto: `${atingidos} de ${total} meteoros atingiram o planeta (−${fmt(perdaChuva)} de energia).`,
            cor: '#ff5a4f',
          });
        }
      }),
      ev.on('aurora', () => {
        // o palco pode cancelar a aurora (aba escondida, animação): só mostra a escolha se ela apareceu mesmo
        queueMicrotask(() => {
          if (jogo.aurora === 'escolha') ui.aurora = true;
        });
      }),
      ev.on('auroraResultado', ({ efeito, bom }) => {
        ui.aurora = false;
        const def = EFEITO_AURORA_POR_ID[efeito];
        toast(
          { icone: def.icone, titulo: `Aurora ${bom ? 'verde' : 'vermelha'}: ${def.nome}`, texto: def.texto, cor: bom ? 'var(--verde)' : '#ff5a4f' },
          5500,
        );
        salvarAgora();
      }),
      ev.on('auroraFim', () => (ui.aurora = false)),
      ev.on('planetaDescoberto', ({ indice }) => {
        const def = planetaDef(indice);
        toast({ icone: 'rocket-flight', titulo: `${def.nome} descoberto!`, texto: 'Abra o mapa e pague a viagem para chegar lá.', cor: def.corDestaque }, 6000);
      }),
      ev.on('zerou', () => void zerar()),
      ev.on('final', () => {
        setTimeout(() => (ui.modal = 'final'), 2500);
      }),
    );

    // o áudio só funciona depois de uma interação
    const destravar = () => sons.destravar();
    window.addEventListener('pointerdown', destravar, { once: true });
    window.addEventListener('keydown', destravar, { once: true });

    return () => desligar.forEach((f) => f());
  });

  async function colapsar() {
    if (!jogo.podeColapsar()) return;
    ui.modal = null;
    ui.animando = true;
    sons.destravar();
    await palco.animarColapso(jogo.estado.colapsos > 0);
    ui.ganhoColapso = jogo.colapsar();
    aplicarCorPlaneta(1);
    salvarAgora();
    palco.entrarHorizonte(true);
    ui.animando = false;
    ui.t++;
  }

  /** 100% das conquistas: o planeta racha, explode e aparece a tela de parabéns. */
  async function zerar() {
    ui.modal = null;
    ui.previa = false;
    ui.animando = true;
    if (!jogo.estado.noHorizonte) await palco.animarExplosao();
    ui.zerou = true;
    salvarAgora();
  }

  function continuarDepoisDoFinal() {
    ui.zerou = false;
    if (!jogo.estado.noHorizonte) palco.restaurarDepoisDoFinal();
    ui.animando = false;
    ui.t++;
  }

  async function renascer() {
    ui.animando = true;
    jogo.renascer();
    aplicarCorPlaneta(jogo.estado.planeta);
    await palco.animarRenascer();
    ui.animando = false;
    ui.ganhoColapso = 0;
    salvarAgora();
    ui.t++;
  }

  function abrir(m: typeof ui.modal) {
    sons.tocar('menu');
    ui.modal = m;
  }

  const offlineRegras = $derived(regrasOffline(jogo.estado));
</script>

<div class="palco" bind:this={host}></div>

{#if pronto && !ui.animando}
  {#if v.noHorizonte}
    <Horizonte aoRenascer={renascer} />
  {:else}
    <div class="interface" class:escondida={v.evento} inert={v.evento}>
    <Hud />
    <Loja />
    <Noticias />

    <nav class="menu">
      <button class="painel" onclick={() => abrir('conquistas')} title="Conquistas" aria-label="Conquistas"><Icone n="trophy" cor="#ffc857" /></button>
      <button class="painel" onclick={() => abrir('estatisticas')} title="Estatísticas" aria-label="Estatísticas"><Icone n="histogram" cor="#4fd1ff" /></button>
      {#if v.podePrevia}
        <button class="painel" onclick={() => (ui.previa = true)} title="Horizonte (árvore de melhorias)" aria-label="Horizonte"><Icone n="eclipse" cor="#c38bff" /></button>
      {/if}
      <button class="painel" onclick={() => abrir('opcoes')} title="Opções" aria-label="Opções"><Icone n="cog" cor="#9aa3c7" /></button>
      {#if v.agentes}
        <button class="painel" onclick={() => abrir('agentes')} title="Agentes Cósmicos" aria-label="Agentes Cósmicos"><Icone n="robot-grab" cor="#ff9f43" /></button>
      {/if}
      {#if v.debug}
        <button class="painel debug" onclick={() => abrir('debug')} title="Debug" aria-label="Debug"><Icone n="bug-net" cor="#5de88f" /></button>
      {/if}
    </nav>

    {#if v.cliques < 5 && v.centro}
      <div class="tutorial" style:left="{v.centro.x}px" style:top="{v.centro.y + v.centro.raio + 34}px">
        <Icone n="click" /> Clique no planeta!
      </div>
    {/if}
    </div>

    {#if ui.previa}
      <Horizonte previa aoFechar={() => (ui.previa = false)} />
    {/if}
  {/if}
{/if}

{#if ui.chuva && !ui.animando}
  <div class="alerta-chuva"></div>
  <div class="aviso-chuva" style:--x="{v.centro?.x ?? 0}px" style:--gaveta="{v.gaveta}px" role="alert">
    <span class="ic"><Icone n="meteor-impact" /></span>
    <span><b>Chuva de meteoros!</b> Toque neles</span>
    <span class="resta num">{v.meteoros}</span>
  </div>
{/if}

{#if ui.aurora && !ui.animando}
  <div class="aposta-aurora" style:--x="{v.centro?.x ?? 0}px" style:--gaveta="{v.gaveta}px" style:--k={v.auroraK} role="dialog" aria-label="Aurora boreal">
    <div class="cabeca">
      <span class="ic"><Icone n="sparkles" /></span>
      <div>
        <b>Aurora boreal!</b>
        <p><span class="longo">Absorver a energia? Pode ser bom… ou ruim.</span><span class="curto">Bom ou ruim?</span></p>
      </div>
    </div>
    <div class="botoes">
      <button class="btn" onclick={() => jogo.ignorarAurora()}>Ignorar</button>
      <button class="btn absorver" onclick={() => { sons.destravar(); jogo.absorverAurora(); }}><Icone n="sparkles" /> Absorver</button>
    </div>
    <div class="tempo"></div>
  </div>
{/if}

{#if ui.banner}
  {#key ui.banner}
    <div class="banner" style:--cor={ui.banner.cor}>
      <div class="cartao">
        <span class="sub">{ui.banner.sub}</span>
        <span class="titulo nome">{ui.banner.titulo}</span>
        <span class="texto">{ui.banner.texto}</span>
      </div>
    </div>
  {/key}
{/if}

<div class="toasts">
  {#each ui.toasts as t (t.id)}
    <div class="toast painel" style:--cor={t.cor ?? 'var(--destaque)'}>
      <span class="ic"><Icone n={t.icone} cor="var(--cor)" /></span>
      <div>
        <b>{t.titulo}</b>
        <p>{t.texto}</p>
      </div>
    </div>
  {/each}
</div>

{#if ui.modal === 'conquistas'}
  <Modal titulo="Conquistas" icone="trophy" largura="760px" aoFechar={() => (ui.modal = null)}><Conquistas /></Modal>
{:else if ui.modal === 'estatisticas'}
  <Modal titulo="Estatísticas" icone="histogram" aoFechar={() => (ui.modal = null)}><Estatisticas /></Modal>
{:else if ui.modal === 'opcoes'}
  <Modal titulo="Opções" icone="cog" aoFechar={() => (ui.modal = null)}><Opcoes /></Modal>
{:else if ui.modal === 'mapa'}
  <Modal titulo="Mapa da galáxia" icone="p-mapa" largura="560px" aoFechar={() => (ui.modal = null)}><Mapa /></Modal>
{:else if ui.modal === 'agentes'}
  <Modal titulo="Agentes Cósmicos" icone="robot-grab" largura="620px" aoFechar={() => (ui.modal = null)}><Agentes /></Modal>
{:else if ui.modal === 'novidades'}
  <Modal titulo="Novidades" icone="scroll-unfurled" largura="480px" aoFechar={fecharNovidades}><Novidades lista={listaNovidades} aoFechar={fecharNovidades} /></Modal>
{:else if ui.modal === 'historico'}
  <Modal titulo="Histórico de atualizações" icone="scroll-unfurled" largura="480px" aoFechar={() => (ui.modal = 'opcoes')}><Historico aoVoltar={() => (ui.modal = 'opcoes')} /></Modal>
{:else if ui.modal === 'debug'}
  <Modal titulo="Modo debug" icone="bug-net" largura="640px" aoFechar={() => (ui.modal = null)}><Debug /></Modal>
{:else if ui.modal === 'colapso'}
  <Modal titulo="Romper a singularidade?" icone="eclipse" largura="460px" aoFechar={() => (ui.modal = null)}>
    <div class="confirmar">
      <p>Toda essa energia ficou pesada demais. Se você continuar, <b>um buraco negro vai engolir o sistema</b> e você vai cair lá dentro.</p>
      <div class="ganho-me num"><Icone n="eclipse" /> +{fmt(v.ganho, 0)} Matéria Escura</div>
      <div class="listas">
        <div>
          <h4>Você perde</h4>
          <ul>
            <li>Energia</li>
            <li>Itens e upgrades</li>
            <li>Planeta atual (volta ao 1)</li>
          </ul>
        </div>
        <div>
          <h4>Você mantém</h4>
          <ul>
            <li>Matéria Escura</li>
            <li>Árvore do Horizonte</li>
            <li>Conquistas e estatísticas</li>
          </ul>
        </div>
      </div>
      <div class="botoes">
        <button class="btn" onclick={() => (ui.modal = null)}>Ainda não</button>
        <button class="btn roxo" onclick={colapsar}>Romper a singularidade</button>
      </div>
    </div>
  </Modal>
{:else if ui.modal === 'offline' && ui.offline}
  <Modal titulo="Bem-vindo de volta!" icone="night-sleep" largura="420px" aoFechar={() => (ui.modal = null)}>
    <div class="confirmar">
      <p>Enquanto você estava fora por <b>{fmtTempo(ui.offline.segundos)}</b>, seus itens continuaram trabalhando.</p>
      <div class="ganho-me num energia"><Icone n="power-lightning" /> +{fmt(ui.offline.ganho)}</div>
      <p class="pequeno">Ganho offline: {Math.round(offlineRegras.pct * 100)}% da produção, até {offlineRegras.limiteHoras}h. Melhore isso no Horizonte.</p>
      <div class="botoes"><button class="btn primario" onclick={() => (ui.modal = null)}>Continuar</button></div>
    </div>
  </Modal>
{:else if ui.modal === 'final'}
  <Modal titulo="Núcleo Galáctico" icone="star-formation" largura="460px" aoFechar={() => (ui.modal = null)}>
    <div class="confirmar">
      <p>Você chegou ao centro da galáxia. Daqui não há mais planetas, mas o jogo ainda não acabou!</p>
      {#if jogo.estado.conquistas.length < CONQUISTAS.length}
        <p>Para zerar o Planet Clicker, complete <b>todas as conquistas</b>. Você já tem <b>{jogo.estado.conquistas.length} de {CONQUISTAS.length}</b>: continue colapsando e completando a árvore para chegar lá.</p>
      {:else}
        <p>E você já tem todas as conquistas. Parabéns!</p>
      {/if}
      <div class="botoes"><button class="btn primario" onclick={() => (ui.modal = null)}>Continuar jogando</button></div>
    </div>
  </Modal>
{/if}

{#if ui.zerou}
  <Zerou aoContinuar={continuarDepoisDoFinal} />
{/if}


<style>
  .palco {
    position: fixed;
    inset: 0;
  }
  /* só agrupa a interface: cada parte continua posicionada por conta própria */
  .interface {
    display: contents;
  }
  .interface > :global(*) {
    transition: opacity 0.3s ease, visibility 0s linear 0s;
  }
  .interface.escondida > :global(*) {
    opacity: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
    transition: opacity 0.3s ease, visibility 0s linear 0.3s;
  }
  .menu {
    position: absolute;
    left: 14px;
    bottom: 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 6;
  }
  .menu button {
    width: 46px;
    height: 46px;
    border-radius: 13px;
    font-size: 20px;
    transition: transform 0.12s;
  }
  .menu button:hover {
    transform: scale(1.08);
  }
  .tutorial {
    position: absolute;
    transform: translateX(-50%);
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(21, 26, 46, 0.85);
    border: 1px solid var(--destaque);
    font-weight: 600;
    pointer-events: none;
    animation: pulsar 1.6s ease infinite, flutuar 1.6s ease-in-out infinite;
    z-index: 5;
  }
  @keyframes flutuar {
    50% {
      translate: 0 -6px;
    }
  }
  .alerta-chuva {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 4;
    box-shadow: inset 0 0 90px rgba(255, 70, 60, 0.55);
    animation: alerta 1.1s ease-in-out infinite;
  }
  @keyframes alerta {
    50% {
      opacity: 0.35;
    }
  }
  /* aviso compacto da chuva: fica logo abaixo do HUD, sem cobrir o planeta */
  .aviso-chuva {
    position: fixed;
    top: 232px;
    left: var(--x);
    translate: -50% 0;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px 6px 12px;
    border-radius: 999px;
    background: rgba(40, 10, 14, 0.88);
    border: 1px solid #ff5a4f;
    color: #ffd9d6;
    font-size: 13px;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 0 18px rgba(255, 90, 79, 0.45);
    animation: aviso-entra 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), pulsar-aviso 1.1s ease-in-out 0.35s infinite;
  }
  .aviso-chuva b {
    color: #ff7a70;
  }
  .aviso-chuva .ic {
    font-size: 16px;
    color: #ff8a1f;
  }
  .aviso-chuva .resta {
    min-width: 24px;
    padding: 1px 7px;
    border-radius: 999px;
    background: #ff5a4f;
    color: #1a0607;
    font-weight: 800;
    text-align: center;
  }
  @keyframes aviso-entra {
    from {
      opacity: 0;
      transform: translateY(-12px) scale(0.9);
    }
  }
  @keyframes pulsar-aviso {
    50% {
      box-shadow: 0 0 4px rgba(255, 90, 79, 0.2);
    }
  }
  /* aposta da aurora: absorver (bom ou ruim) ou ignorar */
  .aposta-aurora {
    position: fixed;
    top: 232px;
    left: var(--x);
    translate: -50% 0;
    z-index: 30;
    width: min(340px, calc(100vw - 24px));
    padding: 10px 10px 12px;
    border-radius: 16px;
    background: linear-gradient(160deg, rgba(20, 30, 52, 0.94), rgba(36, 18, 58, 0.94));
    border: 1px solid rgba(160, 140, 255, 0.55);
    box-shadow: 0 0 26px rgba(111, 231, 255, 0.3), 0 0 40px rgba(194, 123, 255, 0.2);
    overflow: hidden;
    animation: aviso-entra 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), brilho-aurora 3s ease-in-out infinite;
  }
  .aposta-aurora .cabeca {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .aposta-aurora .ic {
    font-size: 22px;
    color: #9fe9ff;
    filter: drop-shadow(0 0 6px #c27bff);
  }
  .aposta-aurora b {
    font-size: 15px;
    background: linear-gradient(90deg, #6fe7ff, #c27bff);
    background-clip: text;
    -webkit-background-clip: text;
    color: transparent;
  }
  .aposta-aurora p {
    margin: 2px 0 0;
    font-size: 13px;
    color: #d6dcff;
  }
  .aposta-aurora .botoes {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }
  .aposta-aurora .btn {
    flex: 1;
    min-height: 40px;
    padding: 6px 10px;
  }
  .aposta-aurora .absorver {
    background: linear-gradient(90deg, #3fb8d8, #9b5de5);
    border-color: transparent;
    color: #fff;
    font-weight: 700;
  }
  .aposta-aurora .curto {
    display: none;
  }
  .aposta-aurora .tempo {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    width: calc(var(--k) * 100%);
    background: linear-gradient(90deg, #6fe7ff, #c27bff);
    transition: width 0.15s linear;
  }
  @keyframes brilho-aurora {
    50% {
      box-shadow: 0 0 14px rgba(194, 123, 255, 0.35), 0 0 30px rgba(111, 231, 255, 0.15);
    }
  }
  .banner {
    position: fixed;
    left: 0;
    right: var(--loja);
    top: 38%;
    display: flex;
    flex-direction: column;
    align-items: center;
    pointer-events: none;
    z-index: 30;
    padding: 0 14px;
    animation: banner 4.2s ease both;
  }
  /* cartão escuro atrás do texto: fica legível mesmo por cima do planeta e dos itens */
  .banner .cartao {
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: min(560px, 100%);
    padding: 14px 26px 16px;
    border-radius: 18px;
    background: rgba(8, 11, 24, 0.82);
    border: 1px solid color-mix(in srgb, var(--cor) 45%, transparent);
    box-shadow:
      0 10px 40px rgba(0, 0, 0, 0.6),
      0 0 30px color-mix(in srgb, var(--cor) 22%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    text-align: center;
  }
  .banner .sub {
    font-size: 12px;
    letter-spacing: 0.4em;
    text-transform: uppercase;
    color: var(--texto-suave);
    /* compensa o espaço que o letter-spacing deixa no fim */
    margin-right: -0.4em;
  }
  .banner .nome {
    font-size: clamp(32px, 6vw, 64px);
    font-weight: 900;
    line-height: 1.1;
    color: var(--cor);
    text-shadow: 0 0 18px color-mix(in srgb, var(--cor) 55%, transparent);
  }
  .banner .texto {
    font-size: 15px;
    margin-top: 6px;
    color: var(--texto);
    line-height: 1.35;
  }
  @keyframes banner {
    0% {
      opacity: 0;
      transform: scale(1.3);
      filter: blur(8px);
    }
    12% {
      opacity: 1;
      transform: scale(1);
      filter: none;
    }
    80% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(-20px);
    }
  }
  .toasts {
    position: fixed;
    left: 74px;
    bottom: 50px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 35;
    pointer-events: none;
    width: min(330px, calc(100% - 90px));
  }
  .toast {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 10px 14px;
    border-color: color-mix(in srgb, var(--cor) 55%, transparent);
    animation: entrar-toast 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  @keyframes entrar-toast {
    from {
      opacity: 0;
      transform: translateX(-30px);
    }
  }
  .toast .ic {
    font-size: 24px;
  }
  .toast b {
    font-size: 13.5px;
    color: var(--cor);
  }
  .toast p {
    font-size: 12px;
    color: var(--texto-suave);
  }
  .confirmar p {
    font-size: 14px;
    line-height: 1.5;
    color: var(--texto-suave);
    margin-bottom: 12px;
  }
  .confirmar b {
    color: var(--texto);
  }
  .ganho-me {
    text-align: center;
    font-size: 26px;
    font-weight: 900;
    color: var(--roxo-claro);
    margin: 10px 0 16px;
    text-shadow: 0 0 20px rgba(155, 93, 229, 0.6);
  }
  .ganho-me.energia {
    color: var(--destaque);
    text-shadow: 0 0 20px color-mix(in srgb, var(--destaque) 60%, transparent);
  }
  .pequeno {
    font-size: 12px !important;
  }
  .listas {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 16px;
  }
  h4 {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--texto-suave);
    margin-bottom: 6px;
  }
  ul {
    list-style: none;
    font-size: 13px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .listas > div:first-child li::before {
    content: '✕ ';
    color: var(--vermelho);
  }
  .listas > div:last-child li::before {
    content: '✓ ';
    color: var(--verde);
  }
  .botoes {
    display: flex;
    gap: 10px;
    justify-content: flex-end;
  }
  @media (max-width: 820px) {
    .menu {
      top: 186px;
      left: 8px;
      bottom: auto;
      gap: 6px;
    }
    .menu button {
      width: 36px;
      height: 36px;
      font-size: 16px;
      border-radius: 10px;
    }
    .banner {
      right: 0;
      /* abaixo do painel do planeta e dos avisos de conquista */
      top: 23%;
    }
    .banner .cartao {
      padding: 10px 18px 12px;
    }
    .banner .texto {
      font-size: 14px;
    }
    /* no celular fica logo acima da loja, longe de onde os meteoros entram */
    .aviso-chuva {
      top: auto;
      bottom: calc(var(--gaveta) + 10px);
      left: 50%;
      font-size: 12px;
      padding: 5px 6px 5px 10px;
    }
    /* no celular fica logo acima da loja, perto do polegar */
    .aposta-aurora {
      top: auto;
      bottom: calc(var(--gaveta) + 10px);
      left: 50%;
    }
  }
  /* tela estreita: tudo numa linha só, para não esconder o planeta */
  @media (max-width: 440px) {
    .aposta-aurora {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 8px 10px;
    }
    .aposta-aurora .cabeca {
      flex: 1;
      min-width: 0;
      align-items: center;
      gap: 6px;
    }
    .aposta-aurora .ic {
      font-size: 18px;
    }
    .aposta-aurora b {
      font-size: 13.5px;
      white-space: nowrap;
    }
    .aposta-aurora p {
      font-size: 12px;
    }
    .aposta-aurora .longo {
      display: none;
    }
    .aposta-aurora .curto {
      display: inline;
    }
    .aposta-aurora .botoes {
      margin-top: 0;
      gap: 6px;
    }
    .aposta-aurora .btn {
      flex: none;
      min-height: 40px;
      padding: 6px 10px;
      font-size: 13px;
    }
    .toasts {
      left: 8px;
      right: 8px;
      top: 56px;
      bottom: auto;
      width: auto;
    }
  }
</style>
