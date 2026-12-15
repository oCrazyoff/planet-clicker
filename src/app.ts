/** Instâncias únicas do jogo e do palco, loop e salvamento automático. */
import { Jogo } from './core/jogo';
import { apagarSave, carregar, salvar } from './core/save';
import { criarEstadoInicial } from './core/estado';
import { definirNotacao } from './core/formatar';
import { Palco } from './palco/palco';
import { sons } from './audio/sons';

const salvo = carregar();
export const jogo = new Jogo(salvo ?? undefined);
export const palco = new Palco();
export const jogadorNovo = !salvo;

export function aplicarOpcoes(): void {
  const o = jogo.estado.opcoes;
  definirNotacao(o.notacao);
  sons.definirVolume(o.volume);
  sons.definirVolumeMusica(o.musica);
}

/** Depois de apagar/recomeçar, nada mais pode salvar por cima até a página recarregar. */
let travado = false;

export function salvarAgora(): void {
  if (!travado) salvar(jogo.estado);
}

/** Apaga tudo e recarrega (Opções → apagar progresso). */
export function apagarTudo(): void {
  travado = true;
  apagarSave();
  location.reload();
}

/** Começar do zero depois de zerar: sem prestígio nenhum, mas guarda opções e recordes. */
export function recomecarDoZero(): void {
  const novo = criarEstadoInicial();
  novo.opcoes = { ...jogo.estado.opcoes };
  novo.recordes = { ...jogo.estado.recordes };
  novo.versaoVista = jogo.estado.versaoVista;
  novo.horizonteVisto = false;
  salvar(novo);
  travado = true;
  location.reload();
}

let ultimo = performance.now();

/** O jogo roda num intervalo (continua com a aba em segundo plano); a tela usa o requestAnimationFrame do Pixi. */
export function iniciarLoop(aoAtualizar: () => void): void {
  setInterval(() => {
    const agora = performance.now();
    const dt = Math.min((agora - ultimo) / 1000, 86400);
    ultimo = agora;
    if (dt > 0) jogo.tick(dt);
    aoAtualizar();
  }, 100);
  setInterval(salvarAgora, 30_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') salvarAgora();
  });
  window.addEventListener('beforeunload', salvarAgora);
}
