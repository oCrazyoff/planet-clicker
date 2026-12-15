import { mount } from 'svelte';
import './estilos/tema.css';
import App from './ui/App.svelte';
import { jogo, palco } from './app';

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
  };
}

export default app;
