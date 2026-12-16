/**
 * Os itens comprados aparecem em volta do planeta e fazem algo que combina com eles.
 * Coordenadas do "mundo": planeta no (0,0) com raio 100.
 */
import { Container, Graphics, Sprite } from 'pixi.js';
import gsap from 'gsap';
import type { ItemId } from '../core/tipos';
import type { Particulas } from './particulas';
import {
  desenharAnelLanca,
  desenharCanhao,
  desenharDrone,
  desenharEstacao,
  desenharFoguete,
  desenharLuva,
  desenharMartelo,
  desenharNave,
  desenharNoLanca,
  desenharPerfuratriz,
  desenharSatelite,
} from './desenhos';
import { rand, texturaBrilho, visiveis } from './util';
import type { NomeSom } from '../audio/sons';

export interface ContextoCena {
  particulas: Particulas;
  tremer(intensidade: number): void;
  apertarPlaneta(forca?: number): void;
  som(nome: NomeSom, opcoes?: { pitch?: number; volume?: number }): void;
  reduzido(): boolean;
}

const RAD = Math.PI / 180;
const ANG_LUVAS = [200, -20, 160, 20, 235, -55, 125, 55].map((a) => a * RAD);
const ANG_MARTELOS = [-90, -62, -118, -34].map((a) => a * RAD);
const ANG_BROCAS = [215, -35, 190, -10, 245, -65].map((a) => a * RAD);
const ANG_FOGUETES = [105, 75, 130, 50, 155, 25].map((a) => a * RAD);
const POS_CANHOES = [
  [-190, -140],
  [-215, 95],
  [195, 150],
];

interface Luva {
  c: Container;
  ang: number;
  fase: number;
  ocupada: boolean;
}
interface Drone {
  c: ReturnType<typeof desenharDrone>;
  ang: number;
  vel: number;
  fase: number;
  freq: number;
  ultimo: number;
}
interface Satelite {
  c: ReturnType<typeof desenharSatelite>;
  ang: number;
  vel: number;
  a: number;
  b: number;
  incl: number;
  feixe: Graphics;
  feixeT: number;
  proxFeixe: number;
}
interface Foguete {
  c: ReturnType<typeof desenharFoguete>;
  ang: number;
  estado: 'espera' | 'subindo' | 'fora' | 'descendo';
  t: number;
  dur: number;
  pad: Graphics;
}
interface Nave {
  c: Container;
  t: number;
  vel: number;
  alvo: number;
  origem: number;
}

export class ItensCena {
  private luvas: Luva[] = [];
  private proxLuva = 0;
  private drones: Drone[] = [];
  private martelos: ReturnType<typeof desenharMartelo>[] = [];
  private satelites: Satelite[] = [];
  private brocas: ReturnType<typeof desenharPerfuratriz>[] = [];
  private foguetes: Foguete[] = [];
  private canhoes: ReturnType<typeof desenharCanhao>[] = [];
  private estacao: ReturnType<typeof desenharEstacao> | null = null;
  private naves: Nave[] = [];
  private anelLanca: Graphics | null = null;
  private nosLanca: Container[] = [];
  private dyson: Container | null = null;
  private dysonPaineis: Graphics | null = null;
  private dysonFeixe = new Graphics();
  private dysonQtd = 0;
  posDyson = { x: -260, y: -180 };
  /** Tempestade solar da aurora: satélites e foguetes ficam parados e apagados. */
  desligados = false;

  private contadorCliques = 0;
  private qtd: Record<ItemId, number> = {
    luva: 0, drone: 0, martelo: 0, satelite: 0, perfuratriz: 0,
    foguete: 0, canhao: 0, estacao: 0, lanca: 0, dyson: 0,
  };

  constructor(
    private cena: Container,
    private ctx: ContextoCena,
  ) {
    this.dysonFeixe.zIndex = -50;
    this.cena.addChild(this.dysonFeixe);
  }

  /**
   * Áreas ocupadas pela cena (coordenadas do mundo): o círculo de tudo que orbita o planeta
   * e, se houver, a estrela da Dyson com o feixe dela. Usado para achar um céu livre.
   */
  ocupado(): { x: number; y: number; r: number }[] {
    let r = 195; // luvas, drones, martelos, foguetes e brocas
    for (const s of this.satelites) r = Math.max(r, s.a + 24);
    for (const c of this.canhoes) r = Math.max(r, Math.hypot(c.x, c.y) + 30);
    if (this.estacao) r = Math.max(r, 310);
    const zonas = [{ x: 0, y: 0, r }];
    if (this.dyson) {
      const { x, y } = this.posDyson;
      zonas.push({ x, y, r: 75 });
      // o feixe da estrela até o planeta
      for (const k of [0.3, 0.55, 0.8]) zonas.push({ x: x * k, y: y * k, r: 45 });
    }
    return zonas;
  }

  private adicionar(obj: Container, z: number): void {
    obj.zIndex = z;
    this.cena.addChild(obj);
    if (!this.ctx.reduzido()) {
      const alvo = obj.scale.x;
      obj.scale.set(0);
      gsap.to(obj.scale, { x: alvo, y: alvo, duration: 0.6, ease: 'back.out(2.5)' });
    }
  }

  private remover(obj: Container): void {
    gsap.killTweensOf(obj);
    gsap.killTweensOf(obj.scale);
    obj.destroy({ children: true });
  }

  /** Ajusta a quantidade de objetos na cena ao que o jogador tem. */
  sincronizar(itens: Record<ItemId, number>): void {
    this.qtd = { ...itens };

    // Luvas
    const nLuvas = visiveis(itens.luva, 8);
    while (this.luvas.length < nLuvas) {
      const i = this.luvas.length;
      const c = desenharLuva();
      const ang = ANG_LUVAS[i];
      c.position.set(Math.cos(ang) * 150, Math.sin(ang) * 150);
      c.rotation = ang + Math.PI;
      this.adicionar(c, 5);
      this.luvas.push({ c, ang, fase: rand(0, 6), ocupada: false });
    }
    while (this.luvas.length > nLuvas) this.remover(this.luvas.pop()!.c);

    // Drones
    const nDrones = visiveis(itens.drone, 8);
    while (this.drones.length < nDrones) {
      const c = desenharDrone();
      this.adicionar(c, 6);
      this.drones.push({ c, ang: rand(0, 6.28), vel: rand(0.35, 0.6) * (Math.random() < 0.5 ? 1 : -1), fase: rand(0, 6), freq: rand(0.7, 1.2), ultimo: 0 });
    }
    while (this.drones.length > nDrones) this.remover(this.drones.pop()!.c);

    // Martelos
    const nMart = visiveis(itens.martelo, 4);
    while (this.martelos.length < nMart) {
      const i = this.martelos.length;
      const c = desenharMartelo();
      const ang = ANG_MARTELOS[i];
      c.position.set(Math.cos(ang) * 158, Math.sin(ang) * 158);
      c.rotation = ang + Math.PI / 2;
      c.ang = ang;
      this.adicionar(c, 7);
      this.martelos.push(c);
    }
    while (this.martelos.length > nMart) this.remover(this.martelos.pop()!);

    // Satélites
    const nSat = visiveis(itens.satelite, 7);
    while (this.satelites.length < nSat) {
      const i = this.satelites.length;
      const c = desenharSatelite();
      const feixe = new Graphics();
      feixe.zIndex = 8.4;
      this.cena.addChild(feixe);
      this.adicionar(c, 3);
      this.satelites.push({
        c, feixe, feixeT: 0, proxFeixe: rand(2, 7),
        ang: rand(0, 6.28), vel: rand(0.25, 0.45),
        a: 165 + i * 9, b: (165 + i * 9) * rand(0.25, 0.42), incl: (i % 2 ? -1 : 1) * rand(0.15, 0.45),
      });
    }
    while (this.satelites.length > nSat) {
      const s = this.satelites.pop()!;
      s.feixe.destroy();
      this.remover(s.c);
    }

    // Perfuratrizes
    const nBrocas = visiveis(itens.perfuratriz, 6);
    while (this.brocas.length < nBrocas) {
      const i = this.brocas.length;
      const c = desenharPerfuratriz();
      const ang = ANG_BROCAS[i];
      c.position.set(Math.cos(ang) * 104, Math.sin(ang) * 104);
      c.rotation = ang + Math.PI / 2;
      c.base = { x: c.x, y: c.y };
      this.adicionar(c, 4);
      this.brocas.push(c);
    }
    while (this.brocas.length > nBrocas) this.remover(this.brocas.pop()!);

    // Foguetes
    const nFog = visiveis(itens.foguete, 6);
    while (this.foguetes.length < nFog) {
      const i = this.foguetes.length;
      const c = desenharFoguete();
      const ang = ANG_FOGUETES[i];
      const pad = new Graphics();
      pad.roundRect(-11, -2, 22, 5, 2).fill(0x5b6478).stroke({ width: 1.4, color: 0x141a33 });
      pad.position.set(Math.cos(ang) * 101, Math.sin(ang) * 101);
      pad.rotation = ang + Math.PI / 2;
      pad.zIndex = 3;
      this.cena.addChild(pad);
      c.rotation = ang + Math.PI / 2;
      this.adicionar(c, 4);
      const f: Foguete = { c, ang, estado: 'espera', t: 0, dur: rand(1, 4), pad };
      this.posicionarFoguete(f, 0);
      this.foguetes.push(f);
    }
    while (this.foguetes.length > nFog) {
      const f = this.foguetes.pop()!;
      f.pad.destroy();
      this.remover(f.c);
    }

    // Canhões
    const nCan = visiveis(itens.canhao, 3);
    while (this.canhoes.length < nCan) {
      const [x, y] = POS_CANHOES[this.canhoes.length];
      const c = desenharCanhao();
      c.position.set(x, y);
      c.rotation = Math.atan2(-y, -x);
      this.adicionar(c, 8);
      this.canhoes.push(c);
    }
    while (this.canhoes.length > nCan) this.remover(this.canhoes.pop()!);

    // Estação + naves
    if (itens.estacao > 0 && !this.estacao) {
      this.estacao = desenharEstacao();
      this.estacao.position.set(215, -165);
      this.adicionar(this.estacao, -5);
    } else if (itens.estacao === 0 && this.estacao) {
      this.remover(this.estacao);
      this.estacao = null;
    }
    const nNaves = itens.estacao > 0 ? visiveis(itens.estacao, 6) : 0;
    while (this.naves.length < nNaves) {
      const c = desenharNave();
      c.zIndex = 6;
      this.cena.addChild(c);
      this.naves.push({ c, t: rand(0, 1), vel: rand(0.25, 0.4), alvo: rand(-2.6, -0.2), origem: rand(0, 6.28) });
    }
    while (this.naves.length > nNaves) this.remover(this.naves.pop()!.c);

    // Lança
    if (itens.lanca > 0 && !this.anelLanca) {
      this.anelLanca = desenharAnelLanca();
      this.adicionar(this.anelLanca, 1);
    } else if (itens.lanca === 0 && this.anelLanca) {
      this.remover(this.anelLanca);
      this.anelLanca = null;
    }
    const nNos = visiveis(itens.lanca, 6);
    while (this.nosLanca.length < nNos) {
      const c = desenharNoLanca();
      this.adicionar(c, 2);
      this.nosLanca.push(c);
    }
    while (this.nosLanca.length > nNos) this.remover(this.nosLanca.pop()!);

    // Dyson
    if (itens.dyson > 0 && !this.dyson) {
      this.dyson = new Container();
      const estrela = new Sprite(texturaBrilho(128));
      estrela.anchor.set(0.5);
      estrela.tint = 0xffd36f;
      estrela.scale.set(0.9);
      estrela.blendMode = 'add';
      const nucleo = new Graphics().circle(0, 0, 14).fill(0xfff6d6);
      this.dysonPaineis = new Graphics();
      this.dyson.addChild(estrela, nucleo, this.dysonPaineis);
      this.dyson.position.set(this.posDyson.x, this.posDyson.y);
      this.adicionar(this.dyson, -60);
      this.dysonQtd = -1;
    } else if (itens.dyson === 0 && this.dyson) {
      this.remover(this.dyson);
      this.dyson = null;
      this.dysonFeixe.clear();
    }
    if (this.dyson && this.dysonPaineis && this.dysonQtd !== itens.dyson) {
      this.dysonQtd = itens.dyson;
      const total = 24;
      const n = Math.min(total, Math.ceil((itens.dyson / 100) * total));
      const g = this.dysonPaineis;
      g.clear();
      for (let i = 0; i < n; i++) {
        const a = (i / total) * Math.PI * 2;
        const x = Math.cos(a) * 22;
        const y = Math.sin(a) * 22;
        g.poly([x - 3, y - 3, x + 3, y - 3, x + 3, y + 3, x - 3, y + 3])
          .fill(0x2f62d1)
          .stroke({ width: 1, color: 0x9cc0ff });
      }
    }
  }

  definirPosDyson(x: number, y: number): void {
    this.posDyson = { x, y };
    if (this.dyson) this.dyson.position.set(x, y);
  }

  // ---------- Reações ao clique ----------

  aoClicar(): void {
    this.contadorCliques++;
    const n = this.contadorCliques;
    if (this.luvas.length) this.peteleco();
    if (this.brocas.length) this.vibrarBrocas();
    if (this.martelos.length && n % 10 === 0) this.martelada();
    if (this.canhoes.length && n % 25 === 0) this.disparo();
    if (this.anelLanca && n % 50 === 0) this.pulso();
  }

  /** Pontas dos canhões (coordenadas do mundo), para atirar nos meteoros. */
  pontasCanhoes(): { x: number; y: number; c: Container }[] {
    return this.canhoes.map((c) => ({ x: c.x, y: c.y, c }));
  }

  /** Ponto de impacto de uma luva (para o número flutuante do auto-clique). */
  pontoLuva(): { x: number; y: number } {
    const l = this.luvas[(this.proxLuva + this.luvas.length - 1) % Math.max(1, this.luvas.length)];
    if (!l) return { x: rand(-60, 60), y: rand(-60, 60) };
    return { x: Math.cos(l.ang) * 100, y: Math.sin(l.ang) * 100 };
  }

  private peteleco(): void {
    for (let k = 0; k < this.luvas.length; k++) {
      const l = this.luvas[this.proxLuva % this.luvas.length];
      this.proxLuva++;
      if (l.ocupada) continue;
      l.ocupada = true;
      const ida = { r: 150 };
      gsap.to(ida, {
        r: 112,
        duration: 0.08,
        ease: 'power2.in',
        onUpdate: () => l.c.position.set(Math.cos(l.ang) * ida.r, Math.sin(l.ang) * ida.r),
        onComplete: () => {
          this.ctx.particulas.emitir(Math.cos(l.ang) * 102, Math.sin(l.ang) * 102, {
            qtd: 5, cor: [0xffffff, 0x4fd1ff], velocidade: [40, 110], vida: [0.2, 0.4], tamanho: [1.5, 3],
            angulo: l.ang, abertura: 1.1,
          });
          gsap.to(ida, {
            r: 150,
            duration: 0.22,
            ease: 'back.out(2)',
            onUpdate: () => l.c.position.set(Math.cos(l.ang) * ida.r, Math.sin(l.ang) * ida.r),
            onComplete: () => (l.ocupada = false),
          });
        },
      });
      return;
    }
  }

  private vibrarBrocas(): void {
    for (const b of this.brocas) {
      const base = b.base;
      gsap.killTweensOf(b);
      b.position.set(base.x + rand(-2, 2), base.y + rand(-2, 2));
      gsap.to(b, { x: base.x, y: base.y, duration: 0.15, ease: 'elastic.out(1, 0.3)' });
      if (Math.random() < 0.5) {
        const ang = b.rotation - Math.PI / 2;
        this.ctx.particulas.emitir(Math.cos(ang) * 98, Math.sin(ang) * 98, {
          qtd: 3, cor: [0x8a6a4a, 0xc9a27a, 0x5b4636], velocidade: [50, 120], vida: [0.3, 0.6],
          tamanho: [1.5, 3.5], angulo: ang, abertura: 0.9, gravidade: 60,
        });
      }
    }
  }

  private martelada(): void {
    const m = this.martelos[Math.floor(this.contadorCliques / 10) % this.martelos.length];
    const ang = m.ang;
    gsap.killTweensOf(m);
    gsap.killTweensOf(m.position);
    const pos = { r: 158 };
    gsap.timeline()
      .to(pos, { r: 180, duration: 0.12, ease: 'power1.out', onUpdate: () => m.position.set(Math.cos(ang) * pos.r, Math.sin(ang) * pos.r) })
      .to(pos, {
        r: 109, duration: 0.09, ease: 'power3.in',
        onUpdate: () => m.position.set(Math.cos(ang) * pos.r, Math.sin(ang) * pos.r),
        onComplete: () => {
          this.ctx.som('martelo');
          this.ctx.tremer(5);
          this.ctx.apertarPlaneta(0.06);
          this.onda(Math.cos(ang) * 100, Math.sin(ang) * 100, 0xff7af5, 70);
          this.ctx.particulas.emitir(Math.cos(ang) * 100, Math.sin(ang) * 100, {
            qtd: 16, cor: [0xff3df2, 0xffb0fa, 0xffffff], velocidade: [80, 220], vida: [0.3, 0.7],
            tamanho: [2, 4], angulo: ang, abertura: 1.4, brilho: true,
          });
        },
      })
      .to(pos, { r: 158, duration: 0.45, ease: 'power2.out', onUpdate: () => m.position.set(Math.cos(ang) * pos.r, Math.sin(ang) * pos.r) });
  }

  private disparo(): void {
    const c = this.canhoes[Math.floor(this.contadorCliques / 25) % this.canhoes.length];
    const dir = Math.atan2(-c.y, -c.x);
    // se o canhão estava mirando um meteoro, volta para o planeta antes de atirar
    gsap.killTweensOf(c, 'rotation');
    c.rotation = dir;
    const ponta = { x: c.x + Math.cos(dir) * 32, y: c.y + Math.sin(dir) * 32 };
    const alvo = { x: -Math.cos(dir) * 100, y: -Math.sin(dir) * 100 };
    gsap.timeline()
      .to(c.carga, { alpha: 1, duration: 0.18 })
      .call(() => {
        this.ctx.som('laser');
        const laser = new Graphics();
        laser.zIndex = 9;
        laser.moveTo(ponta.x, ponta.y).lineTo(alvo.x, alvo.y).stroke({ width: 9, color: 0xffe066, alpha: 0.45 });
        laser.moveTo(ponta.x, ponta.y).lineTo(alvo.x, alvo.y).stroke({ width: 3, color: 0xffffff });
        laser.blendMode = 'add';
        this.cena.addChild(laser);
        gsap.to(laser, { alpha: 0, duration: 0.35, onComplete: () => laser.destroy() });
        this.ctx.tremer(4);
        this.ctx.apertarPlaneta(0.04);
        this.onda(alvo.x, alvo.y, 0xffe066, 50);
        this.ctx.particulas.emitir(alvo.x, alvo.y, {
          qtd: 18, cor: [0xffe066, 0xffffff, 0xff8a1f], velocidade: [60, 200], vida: [0.3, 0.7],
          tamanho: [2, 4], angulo: dir + Math.PI, abertura: 1.3, brilho: true,
        });
        c.x -= Math.cos(dir) * 5;
        c.y -= Math.sin(dir) * 5;
        gsap.to(c, { x: c.x + Math.cos(dir) * 5, y: c.y + Math.sin(dir) * 5, duration: 0.3, ease: 'power2.out' });
      })
      .to(c.carga, { alpha: 0, duration: 0.25 });
  }

  private pulso(): void {
    this.ctx.som('pulso');
    this.ctx.tremer(8);
    this.ctx.apertarPlaneta(0.1);
    this.onda(0, 0, 0xb388ff, 420, 1.1, 14);
    this.onda(0, 0, 0xffffff, 300, 0.8, 4);
    if (this.anelLanca) {
      gsap.fromTo(this.anelLanca.scale, { x: 1.25, y: 1.25 }, { x: 1, y: 1, duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    }
  }

  /** Onda de choque circular. */
  private onda(x: number, y: number, cor: number, raio: number, dur = 0.5, largura = 6): void {
    const g = new Graphics();
    g.zIndex = 9;
    g.position.set(x, y);
    g.blendMode = 'add';
    this.cena.addChild(g);
    const st = { r: 4, a: 1 };
    gsap.to(st, {
      r: raio, a: 0, duration: dur, ease: 'power2.out',
      onUpdate: () => {
        g.clear();
        g.circle(0, 0, st.r).stroke({ width: Math.max(1, largura * st.a), color: cor, alpha: st.a });
      },
      onComplete: () => g.destroy(),
    });
  }

  // ---------- Animação contínua ----------

  private posicionarFoguete(f: Foguete, r: number): void {
    const dist = 112 + r;
    f.c.position.set(Math.cos(f.ang) * dist, Math.sin(f.ang) * dist);
  }

  update(dt: number, t: number): void {
    for (const l of this.luvas) {
      if (!l.ocupada) {
        const r = 150 + Math.sin(t * 1.6 + l.fase) * 4;
        l.c.position.set(Math.cos(l.ang) * r, Math.sin(l.ang) * r);
      }
    }

    for (const d of this.drones) {
      d.ang += d.vel * dt;
      const s = Math.sin(t * d.freq * 1.8 + d.fase);
      const r = 128 + s * 20;
      d.c.position.set(Math.cos(d.ang) * r, Math.sin(d.ang) * r);
      d.c.rotation = Math.sin(t * 3 + d.fase) * 0.15;
      for (const rot of d.c.rotores) rot.scale.x = 0.4 + Math.abs(Math.sin(t * 40 + d.fase)) * 0.6;
      if (s < -0.97 && t - d.ultimo > 1) {
        d.ultimo = t;
        this.ctx.particulas.emitir(Math.cos(d.ang) * 104, Math.sin(d.ang) * 104, {
          qtd: 6, cor: [0x5dffb0, 0xffffff], velocidade: [20, 70], vida: [0.3, 0.6], tamanho: [1.5, 3],
          angulo: d.ang, abertura: 1, brilho: true,
        });
      }
    }

    for (const m of this.martelos) m.aura.alpha = 0.35 + Math.sin(t * 4) * 0.15;

    const cinza = this.desligados ? 0x6a6f80 : 0xffffff;
    for (const s of this.satelites) {
      s.c.tint = cinza;
      if (!this.desligados) s.ang += s.vel * dt;
      const ox = Math.cos(s.ang) * s.a;
      const oy = Math.sin(s.ang) * s.b;
      const x = ox * Math.cos(s.incl) - oy * Math.sin(s.incl);
      const y = ox * Math.sin(s.incl) + oy * Math.cos(s.incl);
      s.c.position.set(x, y);
      const atras = Math.sin(s.ang) < 0;
      // na frente do planeta passa por cima das bases e dos foguetes (z 3 e 4); atrás, por baixo de tudo
      s.c.zIndex = atras ? -3 : 8.5;
      s.c.scale.set(atras ? 0.75 : 1);
      s.c.alpha = atras ? 0.7 : 1;
      s.c.luz.alpha = this.desligados ? 0 : Math.sin(t * 5 + s.a) > 0.6 ? 1 : 0.15;
      s.proxFeixe -= dt;
      if (s.proxFeixe <= 0 && !atras && !this.desligados) {
        s.proxFeixe = rand(4, 9);
        s.feixeT = 0.9;
      }
      s.feixe.clear();
      if (s.feixeT > 0) {
        s.feixeT -= dt;
        const a = Math.sin((s.feixeT / 0.9) * Math.PI) * 0.35;
        const ang = Math.atan2(-y, -x);
        const px = Math.cos(ang + Math.PI / 2) * 40;
        const py = Math.sin(ang + Math.PI / 2) * 40;
        const cx = Math.cos(ang) * 30;
        const cy = Math.sin(ang) * 30;
        s.feixe.poly([x, y, cx + px, cy + py, cx - px, cy - py]).fill({ color: 0x9cf6ff, alpha: a });
      }
    }

    for (const f of this.foguetes) {
      f.c.tint = cinza;
      f.pad.tint = cinza;
      this.atualizarFoguete(f, dt);
    }

    if (this.estacao) {
      this.estacao.anel.rotation += dt * 0.25;
      this.estacao.y = -165 + Math.sin(t * 0.6) * 4;
    }
    for (const n of this.naves) {
      n.t += n.vel * dt;
      if (n.t >= 2) {
        n.t = 0;
        n.alvo = rand(-2.6, -0.2);
      }
      const ida = n.t < 1;
      const k = ida ? n.t : 2 - n.t;
      const e = k * k * (3 - 2 * k);
      const ex = this.estacao ? this.estacao.x : 215;
      const ey = this.estacao ? this.estacao.y : -165;
      const px = Math.cos(n.alvo) * 104;
      const py = Math.sin(n.alvo) * 104;
      const mx = (ex + px) / 2 + 40;
      const my = (ey + py) / 2 - 30;
      const u = 1 - e;
      const x = u * u * ex + 2 * u * e * mx + e * e * px;
      const y = u * u * ey + 2 * u * e * my + e * e * py;
      const dx = x - n.c.x;
      const dy = y - n.c.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.01) n.c.rotation = Math.atan2(dy, dx);
      n.c.position.set(x, y);
      n.c.scale.set(0.6 + 0.4 * (1 - Math.abs(0.5 - k) * 2) + 0.2);
    }

    if (this.anelLanca) {
      this.anelLanca.rotation += dt * 0.3;
      this.nosLanca.forEach((no, i) => {
        const a = -t * 0.3 + (i / this.nosLanca.length) * Math.PI * 2;
        no.position.set(Math.cos(a) * 140, Math.sin(a) * 140);
        no.rotation = t * 1.5;
      });
    }

    this.dysonFeixe.clear();
    if (this.dyson) {
      this.dyson.rotation += dt * 0.08;
      const brilho = 0.07 + 0.05 * Math.sin(t * 2) + Math.min(0.12, this.qtd.dyson * 0.002);
      const { x, y } = this.dyson.position;
      const ang = Math.atan2(-y, -x);
      const px = Math.cos(ang + Math.PI / 2);
      const py = Math.sin(ang + Math.PI / 2);
      this.dysonFeixe
        .poly([x + px * 6, y + py * 6, x - px * 6, y - py * 6, -px * 60, -py * 60, px * 60, py * 60])
        .fill({ color: 0xffe9a6, alpha: brilho });
    }
  }

  private atualizarFoguete(f: Foguete, dt: number): void {
    f.t += dt;
    const c = f.c;
    switch (f.estado) {
      case 'espera':
        c.chama.visible = false;
        c.alpha = 1;
        c.scale.set(1);
        this.posicionarFoguete(f, 0);
        if (f.t >= f.dur && !this.desligados) {
          f.estado = 'subindo';
          f.t = 0;
          f.dur = 2.4;
        }
        break;
      case 'subindo': {
        const k = Math.min(1, f.t / f.dur);
        const r = k * k * 280;
        this.posicionarFoguete(f, r);
        c.chama.visible = true;
        c.chama.scale.set(0.8 + Math.random() * 0.4);
        c.scale.set(1 - k * 0.6);
        c.alpha = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
        if (Math.random() < 0.6) {
          const dist = 112 + r - 14;
          this.ctx.particulas.emitir(Math.cos(f.ang) * dist, Math.sin(f.ang) * dist, {
            qtd: 1, cor: [0xff8a1f, 0xffe066, 0xaaaaaa], velocidade: [10, 40], vida: [0.4, 0.8],
            tamanho: [2, 4.5], fim: 1.6, angulo: f.ang + Math.PI, abertura: 0.4,
          });
        }
        if (k >= 1) {
          f.estado = 'fora';
          f.t = 0;
          f.dur = rand(1.5, 4);
          c.visible = false;
        }
        break;
      }
      case 'fora':
        if (f.t >= f.dur) {
          f.estado = 'descendo';
          f.t = 0;
          f.dur = 2.2;
          c.visible = true;
        }
        break;
      case 'descendo': {
        const k = Math.min(1, f.t / f.dur);
        const inv = 1 - k;
        const r = inv * inv * 280;
        this.posicionarFoguete(f, r);
        c.chama.visible = true;
        c.chama.scale.set(0.5 + Math.random() * 0.3);
        c.scale.set(0.4 + k * 0.6);
        c.alpha = k < 0.2 ? k / 0.2 : 1;
        if (k >= 1) {
          f.estado = 'espera';
          f.t = 0;
          f.dur = rand(2, 5);
          this.ctx.particulas.emitir(Math.cos(f.ang) * 104, Math.sin(f.ang) * 104, {
            qtd: 6, cor: [0xcccccc, 0x999999], velocidade: [20, 60], vida: [0.4, 0.8], tamanho: [2, 4], fim: 1.5,
            angulo: f.ang, abertura: 1.4,
          });
        }
        break;
      }
    }
  }

  /** Esconde/mostra tudo (usado no colapso). */
  todos(): Container[] {
    const lista: Container[] = [
      ...this.luvas.map((l) => l.c),
      ...this.drones.map((d) => d.c),
      ...this.martelos,
      ...this.satelites.map((s) => s.c),
      ...this.brocas,
      ...this.foguetes.map((f) => f.c),
      ...this.foguetes.map((f) => f.pad),
      ...this.canhoes,
      ...this.naves.map((n) => n.c),
      ...this.nosLanca,
    ];
    if (this.estacao) lista.push(this.estacao);
    if (this.anelLanca) lista.push(this.anelLanca);
    if (this.dyson) lista.push(this.dyson);
    return lista;
  }

  /** Remove tudo (depois do colapso a run recomeça do zero). */
  limpar(): void {
    const zero = Object.fromEntries(Object.keys(this.qtd).map((k) => [k, 0])) as Record<ItemId, number>;
    this.sincronizar(zero);
    this.dysonFeixe.clear();
  }
}
