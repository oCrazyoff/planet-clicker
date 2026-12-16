import { mount } from 'svelte';
import './estilos/tema.css';
import App from './ui/App.svelte';
import { jogo, palco } from './app';
import { progresso } from './carregamento';

// Versão de teste (branch `teste`, publicada em /teste/): avisa no título e com um selo na tela.
if (import.meta.env.VITE_TESTE) {
  document.title = '[TESTE] ' + document.title;
  const selo = document.createElement('div');
  selo.textContent = 'TESTE';
  selo.style.cssText =
    'position:fixed;top:calc(6px + env(safe-area-inset-top));left:calc(6px + env(safe-area-inset-left));' +
    'z-index:9999;pointer-events:none;padding:2px 6px;border-radius:6px;background:#f59e0b;color:#111;' +
    'font:700 10px/1.4 Inter,sans-serif;letter-spacing:.08em;opacity:.85';
  document.body.appendChild(selo);
}

progresso(20, 'Preparando o jogo…');
const app = mount(App, { target: document.getElementById('app')! });

// Ferramentas de debug só no modo de desenvolvimento (npm run dev):
// no console do navegador, use `debug.energia(1e9)`, `debug.velocidade(10)` etc.
if (import.meta.env.DEV) {
  const w = window as unknown as Record<string, unknown>;
  w.jogo = jogo;
  w.palco = palco;
  w.debug = {
    energia: (n: number) => {
      jogo.estado.energia += n;
      jogo.estado.energiaRun += n;
      jogo.estado.energiaVida += n;
    },
    velocidade: (n: number) => (jogo.velocidade = n),
    itens: (n: number) => {
      for (const id of Object.keys(jogo.estado.itens) as (keyof typeof jogo.estado.itens)[]) jogo.estado.itens[id] += n;
      jogo.marcarSujo();
      jogo.eventos.emit('compraItem', { item: 'luva', qtd: 0, total: 0 });
    },
    materia: (n: number) => (jogo.estado.materiaEscura += n),
    ovni: () => jogo.eventos.emit('ovni', { frota: false }),
    constelacao: () => jogo.iniciarConstelacao(),
  };
}

export default app;
