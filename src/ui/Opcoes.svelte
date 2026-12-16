<script lang="ts">
  import { untrack } from 'svelte';
  import { jogo, palco, aplicarOpcoes, salvarAgora, apagarTudo } from '../app';
  import { ui, toast } from './ui.svelte';
  import { exportarSave, importarSave } from '../core/save';
  import Icone from './Icone.svelte';
  import { NOVIDADES, VERSAO_ATUAL } from '../data/novidades';

  const o = jogo.estado.opcoes;
  let volume = $state(o.volume);
  let musica = $state(o.musica);
  let notacao = $state(o.notacao);
  let reduzir = $state(o.reduzirAnimacoes);
  let codigo = $state('');
  let confirmarReset = $state(0);
  let toquesVersao = 0;
  let debugLigado = $state(o.debug);

  function tocarVersao() {
    if (debugLigado) return;
    toquesVersao++;
    if (toquesVersao >= 5) {
      o.debug = true;
      debugLigado = true;
      salvarAgora();
      toast({ icone: 'bug-net', titulo: 'Modo debug liberado', texto: 'Use o botão de inseto no menu da esquerda.' });
      ui.t++;
    } else if (toquesVersao >= 2) {
      toast({ icone: 'bug-net', titulo: 'Debug', texto: `Faltam ${5 - toquesVersao} toques.` }, 1200);
    }
  }

  $effect(() => {
    o.volume = volume;
    o.musica = musica;
    o.notacao = notacao;
    o.reduzirAnimacoes = reduzir;
    // untrack: ler ui.t aqui faria o efeito rodar de novo sem parar
    untrack(() => {
      aplicarOpcoes();
      ui.t++;
    });
  });


  async function exportar() {
    codigo = exportarSave(jogo.estado);
    try {
      await navigator.clipboard.writeText(codigo);
      toast({ icone: 'save', titulo: 'Save copiado', texto: 'Guarde esse código em um lugar seguro.' });
    } catch {
      toast({ icone: 'save', titulo: 'Save gerado', texto: 'Copie o código da caixa abaixo.' });
    }
  }

  function importar() {
    try {
      const novo = importarSave(codigo);
      jogo.estado = novo;
      jogo.marcarSujo();
      aplicarOpcoes();
      salvarAgora();
      palco.recarregar();
      ui.modal = null;
      toast({ icone: 'check-mark', titulo: 'Save importado', texto: 'Seu progresso foi carregado.' });
    } catch {
      toast({ icone: 'cancel', titulo: 'Código inválido', texto: 'Confira se copiou o código inteiro.' });
    }
  }

  function resetar() {
    if (confirmarReset < 2) {
      confirmarReset++;
      return;
    }
    apagarTudo();
  }
</script>

<div class="grupo">
  <label>
    <span><Icone n="speaker" /> Efeitos sonoros</span>
    <input type="range" min="0" max="1" step="0.05" bind:value={volume} />
  </label>
  <label>
    <span><Icone n="musical-notes" /> Música ambiente</span>
    <input type="range" min="0" max="1" step="0.05" bind:value={musica} />
  </label>
  <label>
    <span><Icone n="abacus" /> Notação dos números</span>
    <select bind:value={notacao}>
      <option value="curta">Curta (1.5 M, 2.3 Qa)</option>
      <option value="cientifica">Científica (1.5e6)</option>
    </select>
  </label>
  <label class="check">
    <input type="checkbox" bind:checked={reduzir} />
    <span>Reduzir animações (sem tremor de tela, transições mais curtas)</span>
  </label>
</div>

<div class="grupo">
  <h3>Versão</h3>
  <div class="linha-versao">
    <span>Você está na <b class="num">v{VERSAO_ATUAL}</b> <span class="dica">({NOVIDADES[0].data.split('-').reverse().join('/')})</span></span>
    <button class="btn" onclick={() => (ui.modal = 'historico')}><Icone n="scroll-unfurled" /> Histórico de atualizações</button>
  </div>
</div>

<div class="grupo">
  <h3>Save</h3>
  <p class="dica">O jogo salva sozinho a cada 30 segundos e quando você fecha a aba.</p>
  <textarea bind:value={codigo} rows="3" placeholder="Cole aqui um código de save para importar"></textarea>
  <div class="botoes">
    <button class="btn" onclick={exportar}>Exportar</button>
    <button class="btn" onclick={importar} disabled={!codigo.trim()}>Importar</button>
    <button class="btn perigo" onclick={resetar}>
      {confirmarReset === 0 ? 'Apagar tudo' : confirmarReset === 1 ? 'Tem certeza?' : 'Clique de novo para apagar'}
    </button>
  </div>
</div>

<div class="rodape">
  <button class="versao" onclick={tocarVersao}>Planet Clicker v{VERSAO_ATUAL}{debugLigado ? ' · debug ligado' : ''}</button>
  <span>Ícones: game-icons.net (CC BY 3.0)</span>
</div>

<style>
  .rodape {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 11px;
    color: var(--texto-fraco);
    border-top: 1px solid var(--borda);
    padding-top: 10px;
  }
  .linha-versao {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 14px;
  }
  .versao {
    font-size: 11px;
    color: var(--texto-fraco);
  }
  .grupo {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 18px;
  }
  h3 {
    font-size: 13px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--texto-suave);
  }
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 14px;
  }
  label.check {
    justify-content: flex-start;
    cursor: pointer;
  }
  input[type='range'] {
    width: 45%;
    accent-color: var(--destaque);
  }
  input[type='checkbox'] {
    width: 18px;
    height: 18px;
    accent-color: var(--destaque);
  }
  select,
  textarea {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--borda);
    color: var(--texto);
    border-radius: 8px;
    padding: 7px 9px;
    font: inherit;
    font-size: 13px;
  }
  select option {
    background: var(--painel-solido);
  }
  textarea {
    width: 100%;
    resize: vertical;
    font-family: monospace;
    font-size: 11.5px;
    user-select: text;
  }
  .dica {
    font-size: 12.5px;
    color: var(--texto-suave);
  }
  .botoes {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
</style>
