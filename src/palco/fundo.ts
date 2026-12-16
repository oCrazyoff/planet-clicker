import { Container, Sprite, Texture } from 'pixi.js';
import { Nebulosas } from './nebulosas';
import { rand, texturaBrilho, texturaPonto } from './util';

interface Estrela {
  s: Sprite;
  camada: number;
  base: number;
  fase: number;
  vel: number;
}

const VEL_CAMADA = [4, 9, 18];

/** Campo de estrelas com parallax, nebulosas e "warp". */
export class Fundo {
  readonly container = new Container();
  private nebulosas = new Container();
  private estrelasC = new Container();
  /** Nebulosas que surgem e somem aos poucos. */
  readonly nebulosasVivas = new Nebulosas();
  private estrelas: Estrela[] = [];
  private largura = 1;
  private altura = 1;
  /** 0 = normal, 1 = salto espacial (estrelas esticam e correm). */
  warp = 0;
  /** Ponto que puxa as estrelas (colapso). */
  puxar: { x: number; y: number; forca: number } | null = null;
  brilho = 1;

  constructor() {
    this.container.addChild(this.nebulosas, this.nebulosasVivas.container, this.estrelasC);
    const tex = texturaPonto();
    for (let i = 0; i < 260; i++) {
      const camada = i < 150 ? 0 : i < 230 ? 1 : 2;
      const s = new Sprite(tex);
      s.anchor.set(0.5);
      const tam = [0.12, 0.2, 0.3][camada] * rand(0.7, 1.3);
      s.scale.set(tam);
      s.tint = [0xffffff, 0xcfe3ff, 0xfff1d6, 0xd6ccff][Math.floor(Math.random() * 4)];
      this.estrelasC.addChild(s);
      this.estrelas.push({ s, camada, base: rand(0.35, 1), fase: rand(0, 6.28), vel: rand(0.8, 1.2) });
    }
  }

  definirCor(cores: number[], fundo?: number): void {
    this.nebulosasVivas.definirCor(cores, fundo);
    this.nebulosas.removeChildren().forEach((c) => c.destroy());
    const tex: Texture = texturaBrilho(128);
    const posicoes = [
      [0.15, 0.25, 7],
      [0.85, 0.7, 9],
      [0.55, 0.15, 6],
      [0.3, 0.85, 8],
    ];
    posicoes.forEach(([x, y, esc], i) => {
      const s = new Sprite(tex);
      s.anchor.set(0.5);
      s.tint = cores[i % cores.length];
      s.alpha = 0.13;
      s.blendMode = 'add';
      s.scale.set(esc);
      s.position.set(x * this.largura, y * this.altura);
      (s as Sprite & { rel: number[] }).rel = [x, y];
      this.nebulosas.addChild(s);
    });
  }

  redimensionar(l: number, a: number): void {
    const antigoL = this.largura;
    const antigoA = this.altura;
    this.largura = l;
    this.altura = a;
    this.nebulosasVivas.redimensionar(l, a);
    for (const e of this.estrelas) {
      if (antigoL <= 1) e.s.position.set(rand(0, l), rand(0, a));
      else e.s.position.set((e.s.x / antigoL) * l, (e.s.y / antigoA) * a);
    }
    for (const n of this.nebulosas.children) {
      const rel = (n as Sprite & { rel: number[] }).rel;
      n.position.set(rel[0] * l, rel[1] * a);
    }
  }

  update(dt: number, t: number): void {
    const w = this.warp;
    this.nebulosasVivas.update(dt, t, w);
    this.nebulosasVivas.container.alpha = this.brilho;
    for (const e of this.estrelas) {
      const s = e.s;
      let vx = -VEL_CAMADA[e.camada] * e.vel * (1 + w * 60);
      let vy = 0;
      if (this.puxar) {
        const dx = this.puxar.x - s.x;
        const dy = this.puxar.y - s.y;
        const d = Math.max(30, Math.hypot(dx, dy));
        const f = (this.puxar.forca * 9000) / d;
        // espiral: componente radial + tangencial
        vx += (dx / d) * f - (dy / d) * f * 0.6;
        vy += (dy / d) * f + (dx / d) * f * 0.6;
        if (d < 40) {
          s.position.set(Math.random() < 0.5 ? -5 : this.largura + 5, rand(0, this.altura));
          continue;
        }
      }
      s.x += vx * dt;
      s.y += vy * dt;
      if (s.x < -10) s.x += this.largura + 20;
      if (s.x > this.largura + 10) s.x -= this.largura + 20;
      if (s.y < -10) s.y += this.altura + 20;
      if (s.y > this.altura + 10) s.y -= this.altura + 20;
      const piscar = 0.75 + 0.25 * Math.sin(t * 2 * e.vel + e.fase);
      s.alpha = e.base * piscar * this.brilho;
      const esc = [0.12, 0.2, 0.3][e.camada];
      if (w > 0.01) {
        s.rotation = 0;
        s.scale.set(esc * (1 + w * 25 * (e.camada + 1)), esc);
      } else if (this.puxar) {
        s.rotation = Math.atan2(vy, vx);
        s.scale.set(esc * Math.min(8, 1 + Math.hypot(vx, vy) / 120), esc);
      } else {
        s.rotation = 0;
        s.scale.set(esc);
      }
    }
  }
}
