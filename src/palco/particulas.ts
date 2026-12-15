import { Container, Sprite, Texture } from 'pixi.js';
import { rand, texturaBrilho, texturaPonto } from './util';

interface Particula {
  s: Sprite;
  vx: number;
  vy: number;
  vida: number;
  total: number;
  gravidade: number;
  arrasto: number;
  escala0: number;
  escala1: number;
  ativa: boolean;
  alvo?: { x: number; y: number; forca: number };
}

export interface OpcoesEmissao {
  qtd?: number;
  cor?: number | number[];
  velocidade?: [number, number];
  vida?: [number, number];
  tamanho?: [number, number];
  /** Tamanho final relativo (0 = some encolhendo). */
  fim?: number;
  gravidade?: number;
  arrasto?: number;
  /** Ângulo central e abertura (radianos). Sem isso, espalha em círculo. */
  angulo?: number;
  abertura?: number;
  brilho?: boolean;
  alvo?: { x: number; y: number; forca: number };
}

/** Sistema simples de partículas com pool de sprites. */
export class Particulas {
  readonly container = new Container();
  private pool: Particula[] = [];
  private texPonto: Texture;
  private texBrilho: Texture;
  private limite: number;

  constructor(limite = 600) {
    this.limite = limite;
    this.texPonto = texturaPonto();
    this.texBrilho = texturaBrilho(32);
  }

  private pegar(): Particula | null {
    for (const p of this.pool) if (!p.ativa) return p;
    if (this.pool.length >= this.limite) return null;
    const s = new Sprite(this.texPonto);
    s.anchor.set(0.5);
    this.container.addChild(s);
    const p: Particula = { s, vx: 0, vy: 0, vida: 0, total: 1, gravidade: 0, arrasto: 0, escala0: 1, escala1: 0, ativa: false };
    this.pool.push(p);
    return p;
  }

  emitir(x: number, y: number, o: OpcoesEmissao = {}): void {
    const qtd = o.qtd ?? 10;
    const cores = Array.isArray(o.cor) ? o.cor : [o.cor ?? 0xffffff];
    for (let i = 0; i < qtd; i++) {
      const p = this.pegar();
      if (!p) return;
      const ang = o.angulo !== undefined ? o.angulo + rand(-(o.abertura ?? 0.5), o.abertura ?? 0.5) : rand(0, Math.PI * 2);
      const vel = rand(...(o.velocidade ?? [40, 160]));
      p.vx = Math.cos(ang) * vel;
      p.vy = Math.sin(ang) * vel;
      p.total = p.vida = rand(...(o.vida ?? [0.4, 0.9]));
      p.gravidade = o.gravidade ?? 0;
      p.arrasto = o.arrasto ?? 2;
      const tam = rand(...(o.tamanho ?? [2, 5]));
      p.escala0 = tam / 8;
      p.escala1 = (o.fim ?? 0) * p.escala0;
      p.alvo = o.alvo;
      p.s.texture = o.brilho ? this.texBrilho : this.texPonto;
      p.s.tint = cores[Math.floor(Math.random() * cores.length)];
      p.s.position.set(x, y);
      p.s.scale.set(p.escala0);
      p.s.alpha = 1;
      p.s.visible = true;
      p.s.blendMode = o.brilho ? 'add' : 'normal';
      p.ativa = true;
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.ativa) continue;
      p.vida -= dt;
      if (p.vida <= 0) {
        p.ativa = false;
        p.s.visible = false;
        continue;
      }
      if (p.alvo) {
        const dx = p.alvo.x - p.s.x;
        const dy = p.alvo.y - p.s.y;
        p.vx += dx * p.alvo.forca * dt;
        p.vy += dy * p.alvo.forca * dt;
      }
      const k = Math.max(0, 1 - p.arrasto * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.gravidade * dt;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      const t = 1 - p.vida / p.total;
      p.s.scale.set(p.escala0 + (p.escala1 - p.escala0) * t);
      p.s.alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    }
  }

  limpar(): void {
    for (const p of this.pool) {
      p.ativa = false;
      p.s.visible = false;
    }
  }
}
