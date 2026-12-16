/**
 * ET do Raio Trator: depois de comprar a melhoria, ele aparece em cima do planeta quando
 * chegam OVNIs e derruba cada um com a pistolinha de raio. Na onda de OVNIs ganha a
 * segunda pistola e atira bem mais rápido, alternando as mãos.
 */
import { Container, Graphics, Point } from 'pixi.js';
import { desenharEt, type BracoEt } from './desenhos';
import type { Particulas } from './particulas';
import { sons } from '../audio/sons';

export interface AlvoEt<T> {
  x: number;
  y: number;
  ref: T;
}

interface Tiro<T> {
  g: Graphics;
  x: number;
  y: number;
  ang: number;
  vida: number;
  alvo: AlvoEt<T> | null;
  ref: T;
}

/** Ângulo de repouso dos braços (para baixo, um pouco para a frente). */
const REPOUSO = 1.25;
const VEL_TIRO = 1100;

/** Diferença entre dois ângulos, entre -π e π. */
function difAngulo(alvo: number, atual: number): number {
  let d = alvo - atual;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function girarAte(atual: number, alvo: number, passo: number): number {
  const d = difAngulo(alvo, atual);
  return Math.abs(d) <= passo ? alvo : atual + Math.sign(d) * passo;
}

export class EtAtirador<T> {
  readonly container = new Container();
  private et = desenharEt();
  private camadaTiros = new Container();
  private tiros: Tiro<T>[] = [];
  /** 0 = escondido, 1 = em pé no planeta. */
  private entrada = 0;
  private espera = 0;
  private recarga = 0;
  private maoEsq = false;
  private olhando: 1 | -1 = 1;
  private mirados = new Set<T>();
  /** Há quanto tempo cada OVNI está na tela (o ET dá um tempinho antes de atirar). */
  private vistos = new Map<T, number>();
  private t = 0;

  constructor(
    private particulas: Particulas,
    private acertou: (ref: T) => void,
  ) {
    this.et.visible = false;
    this.container.addChild(this.et, this.camadaTiros);
    this.et.bracoDir.rotation = REPOUSO;
    this.et.bracoEsq.rotation = Math.PI - REPOUSO;
  }

  /**
   * `ativo`: tem OVNI na tela (ou chegando). `alvos`: OVNIs visíveis.
   * `pos`: topo do planeta na tela; `escala`: tamanho do ET.
   */
  update(dt: number, ativo: boolean, onda: boolean, alvos: AlvoEt<T>[], pos: { x: number; y: number }, escala: number): void {
    this.t += dt;
    this.atualizarTiros(dt, alvos);
    const vistos = new Map<T, number>();
    for (const a of alvos) vistos.set(a.ref, (this.vistos.get(a.ref) ?? 0) + dt);
    this.vistos = vistos;
    // entra com pulinho quando os OVNIs chegam e some um tempinho depois que acabam
    if (ativo) {
      if (this.entrada === 0) {
        this.recarga = onda ? 0.35 : 0.7;
        this.mirados.clear();
      }
      this.espera = 0.9;
      this.entrada = Math.min(1, this.entrada + dt / 0.35);
    } else if (this.espera > 0) {
      this.espera -= dt;
    } else {
      this.entrada = Math.max(0, this.entrada - dt / 0.25);
    }
    const et = this.et;
    et.visible = this.entrada > 0;
    if (!et.visible) {
      this.mirados.clear();
      return;
    }
    // easeOutBack na entrada
    const k = this.entrada;
    const c1 = 1.9;
    const e = 1 + (c1 + 1) * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
    const s = Math.max(0.0001, e) * escala;
    et.position.set(pos.x, pos.y);

    et.bracoEsq.pistola.visible = onda;
    // escolhe os alvos: os OVNIs que estão há mais tempo na tela e ainda não levaram tiro
    const livres = alvos.filter((a) => !this.mirados.has(a.ref)).sort((a, b) => vistos.get(b.ref)! - vistos.get(a.ref)!);
    let alvoDir: AlvoEt<T> | null;
    let alvoEsq: AlvoEt<T> | null = null;
    if (onda) {
      // duas pistolas: de frente, cada mão cuida de um lado
      this.olhando = 1;
      alvoDir = livres.find((a) => a.x >= pos.x) ?? null;
      alvoEsq = livres.find((a) => a.x < pos.x) ?? null;
    } else {
      // uma pistola: vira para o lado do OVNI
      alvoDir = livres[0] ?? null;
      if (alvoDir) this.olhando = alvoDir.x >= pos.x ? 1 : -1;
    }
    et.scale.set(s * this.olhando, s);
    // respira e balança as antenas
    et.corpo.y = Math.sin(this.t * 4) * 0.8;
    et.antenas.forEach((a, i) => (a.rotation = Math.sin(this.t * 6 + i * 1.7) * 0.25));

    const giro = dt * 14;
    const mirar = (braco: BracoEt, alvo: AlvoEt<T> | null, repouso: number) => {
      braco.rotation = girarAte(braco.rotation, alvo ? this.anguloLocal(braco, alvo) : repouso, alvo ? giro : dt * 6);
      // apontando para a esquerda, a pistola vira para não ficar de cabeça para baixo
      braco.scale.y = Math.cos(braco.rotation) < 0 ? -1 : 1;
      braco.pistola.x += (0 - braco.pistola.x) * Math.min(1, dt * 18);
      braco.clarao.alpha = Math.max(0, braco.clarao.alpha - dt * 6);
    };
    // sem alvo: na onda fica com as duas pistolas para cima, esperando o próximo
    mirar(et.bracoDir, alvoDir, onda ? -0.6 : REPOUSO);
    mirar(et.bracoEsq, alvoEsq, onda ? Math.PI + 0.6 : Math.PI - REPOUSO);

    this.recarga -= dt;
    if (this.recarga > 0 || k < 1) return;
    // na onda alterna as mãos; se a mão da vez não tem alvo, atira com a outra
    let braco = onda && this.maoEsq ? et.bracoEsq : et.bracoDir;
    let alvo = braco === et.bracoEsq ? alvoEsq : alvoDir;
    if (!alvo && onda) {
      braco = braco === et.bracoEsq ? et.bracoDir : et.bracoEsq;
      alvo = braco === et.bracoEsq ? alvoEsq : alvoDir;
    }
    if (!alvo) return;
    // espera o OVNI aparecer direito antes de atirar e a mira chegar nele
    if (vistos.get(alvo.ref)! < (onda ? 0.25 : 0.8)) return;
    if (Math.abs(difAngulo(this.anguloLocal(braco, alvo), braco.rotation)) > 0.15) return;
    this.atirar(braco, alvo);
    this.recarga = onda ? 0.32 : 0.8;
    this.maoEsq = braco === et.bracoDir;
  }

  /** Ângulo do braço (no espaço do ET, que pode estar virado) para apontar a pistola no alvo. */
  private anguloLocal(braco: BracoEt, alvo: { x: number; y: number }): number {
    const ombro = braco.parent!.toGlobal(braco.position);
    return Math.atan2(alvo.y - ombro.y, (alvo.x - ombro.x) * this.olhando);
  }

  private atirar(braco: BracoEt, alvo: AlvoEt<T>): void {
    this.mirados.add(alvo.ref);
    const boca = braco.toGlobal(new Point(25, -1.5));
    const ang = Math.atan2(alvo.y - boca.y, alvo.x - boca.x);
    const g = new Graphics();
    g.blendMode = 'add';
    g.roundRect(-14, -4, 24, 8, 4).fill({ color: 0x5dffb0, alpha: 0.45 });
    g.roundRect(-10, -1.6, 18, 3.2, 1.6).fill(0xeafff4);
    g.position.set(boca.x, boca.y);
    g.rotation = ang;
    this.camadaTiros.addChild(g);
    this.tiros.push({ g, x: boca.x, y: boca.y, ang, vida: 1.2, alvo, ref: alvo.ref });
    // coice e clarão na ponta da pistola
    braco.pistola.x = -3;
    braco.clarao.alpha = 1;
    this.particulas.emitir(boca.x, boca.y, { qtd: 5, cor: [0x5dffb0, 0xffffff], velocidade: [30, 110], vida: [0.15, 0.35], tamanho: [1.5, 3], brilho: true });
    sons.tocar('laser', { volume: 0.45 });
  }

  private atualizarTiros(dt: number, alvos: AlvoEt<T>[]): void {
    for (const tiro of [...this.tiros]) {
      tiro.vida -= dt;
      // segue o OVNI (ele continua andando); se o jogador pegar antes, o tiro segue reto e some
      const alvo = alvos.find((a) => a.ref === tiro.ref) ?? null;
      tiro.alvo = alvo;
      if (alvo) tiro.ang = Math.atan2(alvo.y - tiro.y, alvo.x - tiro.x);
      const passo = VEL_TIRO * dt;
      if (alvo && Math.hypot(alvo.x - tiro.x, alvo.y - tiro.y) <= passo + 14) {
        this.particulas.emitir(alvo.x, alvo.y, { qtd: 14, cor: [0x5dffb0, 0xeafff4], velocidade: [60, 220], vida: [0.2, 0.5], tamanho: [2, 4], brilho: true });
        this.removerTiro(tiro);
        this.acertou(tiro.ref);
        continue;
      }
      tiro.x += Math.cos(tiro.ang) * passo;
      tiro.y += Math.sin(tiro.ang) * passo;
      tiro.g.position.set(tiro.x, tiro.y);
      tiro.g.rotation = tiro.ang;
      if (!alvo) tiro.g.alpha = Math.max(0, tiro.g.alpha - dt * 4);
      if (tiro.vida <= 0 || tiro.g.alpha <= 0) this.removerTiro(tiro);
    }
  }

  private removerTiro(tiro: Tiro<T>): void {
    tiro.g.destroy();
    this.tiros = this.tiros.filter((x) => x !== tiro);
  }

  /** Tira o ET e os tiros da tela na hora (troca de planeta, Horizonte). */
  limpar(): void {
    for (const tiro of this.tiros) tiro.g.destroy();
    this.tiros = [];
    this.entrada = 0;
    this.espera = 0;
    this.mirados.clear();
    this.vistos.clear();
    this.et.visible = false;
  }
}
