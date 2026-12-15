import { Container, Text, TextStyle } from 'pixi.js';
import { rand } from './util';

interface Numero {
  t: Text;
  vida: number;
  total: number;
  vy: number;
  vx: number;
  ativa: boolean;
  escala: number;
}

const estiloBase = new TextStyle({
  fontFamily: 'Orbitron, Inter, sans-serif',
  fontWeight: '700',
  fontSize: 22,
  fill: 0xffffff,
  stroke: { color: 0x0b0e1a, width: 4, join: 'round' },
  dropShadow: { color: 0x000000, alpha: 0.4, blur: 4, distance: 2, angle: Math.PI / 2 },
});

/** Números flutuantes "+123" que sobem e somem. */
export class Numeros {
  readonly container = new Container();
  private pool: Numero[] = [];

  mostrar(x: number, y: number, texto: string, opcoes: { cor?: number; escala?: number; vida?: number } = {}): void {
    let n = this.pool.find((p) => !p.ativa);
    if (!n) {
      if (this.pool.length >= 60) n = this.pool.reduce((a, b) => (a.vida < b.vida ? a : b));
      else {
        const t = new Text({ text: '', style: estiloBase.clone() });
        t.anchor.set(0.5);
        this.container.addChild(t);
        n = { t, vida: 0, total: 1, vy: 0, vx: 0, ativa: false, escala: 1 };
        this.pool.push(n);
      }
    }
    n.t.text = texto;
    n.t.style.fill = opcoes.cor ?? 0xffffff;
    n.t.position.set(x + rand(-14, 14), y + rand(-8, 8));
    n.escala = opcoes.escala ?? 1;
    n.t.scale.set(n.escala * 0.4);
    n.t.alpha = 1;
    n.t.visible = true;
    n.total = n.vida = opcoes.vida ?? 1.1;
    n.vy = -rand(70, 100);
    n.vx = rand(-15, 15);
    n.ativa = true;
    // o mais recente fica por cima
    this.container.addChild(n.t);
  }

  update(dt: number): void {
    for (const n of this.pool) {
      if (!n.ativa) continue;
      n.vida -= dt;
      if (n.vida <= 0) {
        n.ativa = false;
        n.t.visible = false;
        continue;
      }
      const t = 1 - n.vida / n.total;
      n.t.y += n.vy * dt;
      n.t.x += n.vx * dt;
      n.vy *= 1 - 1.8 * dt;
      // "pop": cresce rápido, depois assenta
      const pop = t < 0.12 ? 0.4 + (t / 0.12) * 0.8 : 1.2 - Math.min(0.2, (t - 0.12) * 1.2);
      n.t.scale.set(n.escala * pop);
      n.t.alpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
    }
  }
}
