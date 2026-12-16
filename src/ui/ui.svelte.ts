import type { QtdCompra } from '../core/jogo';

export type Modal = null | 'conquistas' | 'estatisticas' | 'opcoes' | 'colapso' | 'offline' | 'final' | 'mapa' | 'debug' | 'agentes' | 'novidades' | 'historico';

export interface Toast {
  id: number;
  icone: string;
  titulo: string;
  texto: string;
  cor?: string;
}

export interface Banner {
  titulo: string;
  sub: string;
  texto: string;
  cor: string;
}

/** Estado reativo só da interface. `t` muda ~10× por segundo e faz os valores do jogo serem relidos. */
export const ui = $state({
  t: 0,
  qtd: 1 as QtdCompra,
  modal: null as Modal,
  animando: false,
  previa: false,
  ganhoColapso: 0,
  toasts: [] as Toast[],
  banner: null as Banner | null,
  offline: null as { segundos: number; ganho: number } | null,
  abaMobile: 'itens' as 'itens' | 'upgrades',
  /** Tela de "você zerou o jogo" aberta. */
  zerou: false,
  /** Gaveta da loja no celular: aberta ou recolhida. */
  gavetaAberta: true,
  /** Chuva de meteoros acontecendo (borda vermelha de alerta). */
  chuva: false,
  /** Aurora boreal esperando o jogador decidir se absorve. */
  aurora: false,
});

let proximoId = 1;

export function toast(t: Omit<Toast, 'id'>, duracao = 4000): void {
  const id = proximoId++;
  ui.toasts.push({ ...t, id });
  if (ui.toasts.length > 4) ui.toasts.shift();
  setTimeout(() => {
    const i = ui.toasts.findIndex((x) => x.id === id);
    if (i >= 0) ui.toasts.splice(i, 1);
  }, duracao);
}

let timerBanner: ReturnType<typeof setTimeout> | undefined;

export function mostrarBanner(b: Banner, duracao = 4200): void {
  ui.banner = b;
  clearTimeout(timerBanner);
  timerBanner = setTimeout(() => (ui.banner = null), duracao);
}
