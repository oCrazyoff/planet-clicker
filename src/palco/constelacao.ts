/**
 * Evento da constelação: um desenho de estrelas aparece no fundo, num canto livre da tela,
 * e o jogador liga as estrelas (tocando ou arrastando o dedo de uma para a outra).
 */
import { Container, Graphics, Sprite, Text, type FederatedPointerEvent } from 'pixi.js';
import { rand, texturaBrilho, texturaPonto } from './util';

interface Molde {
  nome: string;
  /** Pontos num quadrado 0..1 (largura x altura relativas em `prop`). */
  pts: [number, number][];
  arestas: [number, number][];
  /** Proporção largura/altura do desenho. */
  prop: number;
}

/** Desenhos de constelações inventadas para o jogo. */
export const MOLDES: Molde[] = [
  {
    nome: 'O Foguete',
    prop: 0.7,
    pts: [[0.5, 0], [0.3, 0.3], [0.7, 0.3], [0.3, 0.72], [0.7, 0.72], [0.05, 1], [0.95, 1]],
    arestas: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6]],
  },
  {
    nome: 'A Baleia',
    prop: 1.7,
    pts: [[0, 0.55], [0.22, 0.25], [0.55, 0.15], [0.8, 0.4], [1, 0.1], [1, 0.75], [0.6, 0.8], [0.25, 0.8]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [3, 6], [6, 7], [7, 0]],
  },
  {
    nome: 'O Gato',
    prop: 1,
    pts: [[0.12, 0], [0.35, 0.3], [0.65, 0.3], [0.88, 0], [0.9, 0.62], [0.5, 1], [0.1, 0.62]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]],
  },
  {
    nome: 'A Pipa',
    prop: 0.8,
    pts: [[0.5, 0], [1, 0.38], [0.5, 0.7], [0, 0.38], [0.7, 1]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [2, 4]],
  },
  {
    nome: 'A Serpente',
    prop: 1.8,
    pts: [[0, 0.25], [0.2, 0.75], [0.4, 0.2], [0.6, 0.8], [0.8, 0.3], [1, 0.7]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]],
  },
  {
    nome: 'O Cálice',
    prop: 0.85,
    pts: [[0, 0], [1, 0], [0.72, 0.45], [0.5, 0.55], [0.28, 0.45], [0.5, 1], [0.2, 1], [0.8, 1]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 5], [5, 6], [5, 7]],
  },
  {
    nome: 'A Coroa',
    prop: 1.4,
    pts: [[0, 1], [1, 1], [1, 0.1], [0.75, 0.55], [0.5, 0], [0.25, 0.55], [0, 0.1]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]],
  },
  {
    nome: 'O Peixe',
    prop: 1.6,
    pts: [[0, 0.5], [0.3, 0.12], [0.68, 0.38], [1, 0.08], [1, 0.92], [0.68, 0.62], [0.3, 0.88]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [2, 5]],
  },
  {
    nome: 'O Machado',
    prop: 0.9,
    pts: [[0.15, 1], [0.45, 0.55], [0.6, 0.3], [0.35, 0.1], [0.75, 0], [1, 0.35], [0.85, 0.6]],
    arestas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 2]],
  },
];

/** Quanto tempo a constelação fica no céu (s). */
export const DURACAO_CONSTELACAO = 30;
/** Distância (px de tela) para o dedo "pegar" uma estrela. */
const RAIO_TOQUE = 30;

interface EstrelaC {
  x: number;
  y: number;
  brilho: Sprite;
  nucleo: Sprite;
  fase: number;
  /** Atraso para acender (s). */
  surge: number;
}

interface Ligacao {
  a: number;
  b: number;
  feita: boolean;
  /** 0..1, anima a linha sendo desenhada. */
  k: number;
}

export interface ContextoConstelacao {
  /** Retângulo livre da tela (sem HUD e sem loja). */
  area(): { x0: number; x1: number; y0: number; y1: number };
  planeta(): { x: number; y: number; r: number };
  cor(): number;
  reduzido(): boolean;
  /** Uma estrela foi ligada (para som e partículas). */
  ligou(x: number, y: number, n: number, total: number): void;
  /** Todas ligadas. */
  completou(x: number, y: number, estrelas: { x: number; y: number }[], nome: string): void;
  /** Sumiu (completa ou não). */
  terminou(): void;
}

/** Distância do ponto (px, py) até o segmento a-b. */
function distSegmento(px: number, py: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const k = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (a[0] + dx * k), py - (a[1] + dy * k));
}

function misturar(a: number, b: number, k: number): number {
  const r = ((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k;
  const g = ((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k;
  const bl = (a & 255) * (1 - k) + (b & 255) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

export class Constelacao {
  readonly container = new Container();
  private linhasGuia = new Graphics();
  private linhas = new Graphics();
  private estrelasC = new Container();
  private rotulo: Text;
  private estrelas: EstrelaC[] = [];
  private ligacoes: Ligacao[] = [];
  private atual = -1;
  private dedo: { x: number; y: number } | null = null;
  private arrastando = false;
  private t = 0;
  private fim = 0;
  /** null = sem constelação; 'ativa'; 'completa' (brilhando antes de sumir); 'sumindo'. */
  private fase: 'ativa' | 'completa' | 'sumindo' | null = null;
  private corLinha = 0xffffff;
  private molde: Molde = MOLDES[0];
  private centro = { x: 0, y: 0 };
  private anel = new Graphics();

  constructor(private ctx: ContextoConstelacao) {
    this.linhasGuia.blendMode = 'add';
    this.linhas.blendMode = 'add';
    this.rotulo = new Text({
      text: '',
      style: {
        fontFamily: 'Orbitron, sans-serif', fontSize: 13, fontWeight: '900', fill: 0xffffff,
        stroke: { color: 0x0b0e1a, width: 4 }, letterSpacing: 1, align: 'center',
      },
    });
    this.rotulo.anchor.set(0.5, 1);
    this.container.addChild(this.linhasGuia, this.linhas, this.anel, this.estrelasC, this.rotulo);
    this.container.visible = false;
    // a área de toque é a própria camada: o planeta, por cima, continua recebendo os cliques dele
    this.container.eventMode = 'static';
    this.container.on('pointerdown', (e: FederatedPointerEvent) => this.apertar(e));
    this.container.on('globalpointermove', (e: FederatedPointerEvent) => this.mover(e));
    addEventListener('pointerup', () => this.soltar());
    addEventListener('pointercancel', () => this.soltar());
  }

  get ativa(): boolean {
    return this.fase !== null;
  }

  /** Mostra uma constelação nova. Devolve false se não houver espaço livre na tela. */
  mostrar(): boolean {
    this.limpar();
    const molde = MOLDES[Math.floor(Math.random() * MOLDES.length)];
    const lugar = this.escolherLugar(molde);
    if (!lugar) return false;
    this.molde = molde;
    const { cx, cy, l, a, ang, espelho } = lugar;
    this.centro = { x: cx, y: cy };
    const pos = this.posicoes(molde, cx, cy, l, a, ang, espelho);
    const base = this.ctx.cor();
    this.corLinha = misturar(base, 0xffffff, 0.45);
    const texB = texturaBrilho(64);
    const texP = texturaPonto();
    // ordem de surgimento: da esquerda para a direita, como se o céu fosse revelando
    const ordem = molde.pts.map((p, i) => ({ i, x: espelho ? 1 - p[0] : p[0] })).sort((p, q) => p.x - q.x);
    pos.forEach(([x, y], i) => {
      const brilho = new Sprite(texB);
      brilho.anchor.set(0.5);
      brilho.blendMode = 'add';
      brilho.tint = misturar(base, 0xffffff, 0.25);
      brilho.position.set(x, y);
      const nucleo = new Sprite(texP);
      nucleo.anchor.set(0.5);
      nucleo.tint = misturar(base, 0xffffff, 0.85);
      nucleo.position.set(x, y);
      this.estrelasC.addChild(brilho, nucleo);
      const surge = 0.25 + ordem.findIndex((o) => o.i === i) * 0.12;
      this.estrelas.push({ x, y, brilho, nucleo, fase: rand(0, 6.28), surge });
    });
    this.ligacoes = molde.arestas.map(([a2, b]) => ({ a: a2, b, feita: false, k: 0 }));
    const topo = Math.min(...this.estrelas.map((e) => e.y));
    this.rotulo.text = 'LIGUE AS ESTRELAS';
    this.rotulo.style.fill = this.corLinha;
    this.rotulo.position.set(cx, topo - 18);
    this.encaixarRotulo();
    this.rotulo.alpha = 0;
    this.t = 0;
    this.fim = DURACAO_CONSTELACAO;
    this.fase = 'ativa';
    this.container.alpha = 1;
    this.container.visible = true;
    this.atualizarHitArea();
    return true;
  }

  /** Sorteia um lugar livre para o desenho: nenhuma estrela nem linha passa por trás do planeta. */
  private escolherLugar(molde: Molde): { cx: number; cy: number; l: number; a: number; ang: number; espelho: boolean } | null {
    const ar = this.ctx.area();
    const pl = this.ctx.planeta();
    const W = ar.x1 - ar.x0;
    const margem = 22;
    for (let tamanho = 1; tamanho >= 0.55; tamanho -= 0.075) {
      // lado maior do desenho: ~42% da largura livre (limitado nos computadores)
      const lado = Math.min(Math.max(W * 0.42, 130), 230) * tamanho;
      const l = molde.prop >= 1 ? lado : lado * molde.prop;
      const a = molde.prop >= 1 ? lado / molde.prop : lado;
      for (let tent = 0; tent < 50; tent++) {
        const ang = rand(-0.35, 0.35);
        const espelho = Math.random() < 0.5;
        const cx = rand(ar.x0, ar.x1);
        const cy = rand(ar.y0, ar.y1);
        const pts = this.posicoes(molde, cx, cy, l, a, ang, espelho);
        // dentro da área (o rótulo fica em cima do desenho)
        const topo = Math.min(...pts.map((p) => p[1]));
        if (topo - 26 < ar.y0) continue;
        if (pts.some(([x, y]) => x < ar.x0 + margem || x > ar.x1 - margem || y > ar.y1 - margem)) continue;
        // longe do planeta: estrelas e linhas
        if (pts.some(([x, y]) => Math.hypot(x - pl.x, y - pl.y) < pl.r * 1.1 + 16)) continue;
        if (molde.arestas.some(([i, j]) => distSegmento(pl.x, pl.y, pts[i], pts[j]) < pl.r * 1.05)) continue;
        return { cx, cy, l, a, ang, espelho };
      }
    }
    return null;
  }

  private posicoes(molde: Molde, cx: number, cy: number, l: number, a: number, ang: number, espelho: boolean): [number, number][] {
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    return molde.pts.map(([px, py]) => {
      const lx = ((espelho ? 1 - px : px) - 0.5) * l;
      const ly = (py - 0.5) * a;
      return [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos];
    });
  }

  /** A camada só aceita toque perto das estrelas (o resto da tela continua livre). */
  private atualizarHitArea(): void {
    const est = this.estrelas;
    this.container.hitArea = {
      contains: (x: number, y: number) =>
        this.fase === 'ativa' && est.some((e) => Math.hypot(e.x - x, e.y - y) < RAIO_TOQUE),
    };
  }

  private estrelaPerto(x: number, y: number): number {
    let melhor = -1;
    let dMelhor = RAIO_TOQUE;
    this.estrelas.forEach((e, i) => {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < dMelhor && this.t > e.surge) {
        dMelhor = d;
        melhor = i;
      }
    });
    return melhor;
  }

  private apertar(e: FederatedPointerEvent): void {
    if (this.fase !== 'ativa') return;
    const i = this.estrelaPerto(e.global.x, e.global.y);
    if (i < 0) return;
    this.arrastando = true;
    this.dedo = { x: e.global.x, y: e.global.y };
    // tocar uma vizinha da estrela escolhida liga as duas; senão, escolhe essa
    if (this.atual >= 0 && this.atual !== i && this.tentarLigar(this.atual, i)) return;
    this.atual = i;
  }

  private mover(e: FederatedPointerEvent): void {
    if (!this.arrastando || this.fase !== 'ativa') return;
    this.dedo = { x: e.global.x, y: e.global.y };
    const i = this.estrelaPerto(e.global.x, e.global.y);
    if (i >= 0 && i !== this.atual && this.atual >= 0) {
      if (this.tentarLigar(this.atual, i)) return;
      // passou por uma estrela já ligada à atual: segue a partir dela
      if (this.ligacoes.some((l) => l.feita && ((l.a === this.atual && l.b === i) || (l.b === this.atual && l.a === i)))) this.atual = i;
    }
  }

  private soltar(): void {
    this.arrastando = false;
    this.dedo = null;
  }

  private tentarLigar(de: number, para: number): boolean {
    const l = this.ligacoes.find((x) => !x.feita && ((x.a === de && x.b === para) || (x.b === de && x.a === para)));
    if (!l) return false;
    l.feita = true;
    // a linha cresce saindo da estrela de onde o jogador veio
    if (l.a !== de) [l.a, l.b] = [l.b, l.a];
    this.atual = para;
    const feitas = this.ligacoes.filter((x) => x.feita).length;
    const s = this.estrelas[para];
    this.ctx.ligou(s.x, s.y, feitas, this.ligacoes.length);
    if (feitas === this.ligacoes.length) this.completar();
    return true;
  }

  private completar(): void {
    this.fase = 'completa';
    this.atual = -1;
    this.soltar();
    this.fim = 2.4;
    this.rotulo.text = `✦ ${this.molde.nome.toUpperCase()} ✦`;
    this.rotulo.style.fill = 0xffffff;
    this.rotulo.alpha = 1;
    this.encaixarRotulo();
    this.ctx.completou(this.centro.x, this.centro.y, this.estrelas.map((e) => ({ x: e.x, y: e.y })), this.molde.nome);
  }

  /** Não deixa o texto sair pela lateral da tela. */
  private encaixarRotulo(): void {
    const ar = this.ctx.area();
    const meia = this.rotulo.width / 2 + 8;
    this.rotulo.x = Math.max(ar.x0 + meia, Math.min(ar.x1 - meia, this.centro.x));
  }

  /** Some sem dar nada (colapso, horizonte, recarregar). */
  limpar(): void {
    const tinha = this.fase !== null;
    this.estrelasC.removeChildren().forEach((c) => c.destroy());
    this.estrelas = [];
    this.ligacoes = [];
    this.linhas.clear();
    this.linhasGuia.clear();
    this.anel.clear();
    this.atual = -1;
    this.soltar();
    this.fase = null;
    this.container.visible = false;
    if (tinha) this.ctx.terminou();
  }

  update(dt: number): void {
    if (!this.fase) return;
    this.t += dt;
    this.fim -= dt;
    const t = this.t;
    if (this.fim <= 0) {
      if (this.fase === 'sumindo' || this.fase === 'completa') {
        this.limpar();
        return;
      }
      // o tempo acabou: some devagar
      this.fase = 'sumindo';
      this.atual = -1;
      this.soltar();
      this.fim = 1.6;
    }
    if (this.fase === 'sumindo') this.container.alpha = Math.max(0, this.fim / 1.6);
    else if (this.fase === 'completa') this.container.alpha = Math.min(1, this.fim / 1);

    const reduzido = this.ctx.reduzido();
    const acabando = this.fase === 'ativa' && this.fim < 5;
    // estrelas: acendem uma a uma e cintilam
    this.estrelas.forEach((e, i) => {
      const k = Math.max(0, Math.min(1, (t - e.surge) / 0.5));
      const ligada = this.ligacoes.some((l) => l.feita && (l.a === i || l.b === i));
      const cint = reduzido ? 1 : 0.8 + 0.2 * Math.sin(t * 3 + e.fase);
      const piscaFim = acabando ? 0.65 + 0.35 * Math.sin(t * 9 + e.fase) : 1;
      const destaque = this.fase === 'completa' ? 1.5 : ligada ? 1.2 : 1;
      e.brilho.alpha = k * 0.85 * cint * piscaFim;
      e.brilho.scale.set((0.55 + (ligada ? 0.15 : 0)) * destaque * (0.6 + 0.4 * k));
      e.nucleo.alpha = k * piscaFim;
      e.nucleo.scale.set(0.42 * (ligada ? 1.15 : 1) * (0.4 + 0.6 * k));
    });
    this.rotulo.alpha = this.fase === 'ativa' ? Math.min(1, Math.max(0, (t - 0.8) / 0.5)) * (0.75 + 0.25 * Math.sin(t * 4)) : this.rotulo.alpha;

    // linhas-guia tracejadas (o caminho que falta)
    const g = this.linhasGuia;
    g.clear();
    if (this.fase === 'ativa') {
      const kGuia = Math.max(0, Math.min(1, (t - 1) / 0.6));
      for (const l of this.ligacoes) {
        if (l.feita) continue;
        const a = this.estrelas[l.a];
        const b = this.estrelas[l.b];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const n = Math.max(1, Math.floor(d / 9));
        for (let s = 0; s < n; s += 2) {
          const k0 = s / n;
          const k1 = Math.min(1, (s + 1) / n);
          g.moveTo(a.x + (b.x - a.x) * k0, a.y + (b.y - a.y) * k0).lineTo(a.x + (b.x - a.x) * k1, a.y + (b.y - a.y) * k1);
        }
      }
      g.stroke({ width: 1.5, color: this.corLinha, alpha: 0.28 * kGuia });
    }

    // linhas ligadas: brilho largo + fio claro
    const ln = this.linhas;
    ln.clear();
    const forte = this.fase === 'completa' ? 1 + 0.6 * Math.max(0, Math.sin(Math.min(1, (2.4 - this.fim) / 0.5) * Math.PI)) : 1;
    for (const l of this.ligacoes) {
      if (!l.feita) continue;
      l.k = Math.min(1, l.k + dt * 7);
      const a = this.estrelas[l.a];
      const b = this.estrelas[l.b];
      const bx = a.x + (b.x - a.x) * l.k;
      const by = a.y + (b.y - a.y) * l.k;
      ln.moveTo(a.x, a.y).lineTo(bx, by).stroke({ width: 7 * forte, color: this.corLinha, alpha: 0.22 });
      ln.moveTo(a.x, a.y).lineTo(bx, by).stroke({ width: 2.2, color: 0xffffff, alpha: Math.min(1, 0.85 * forte) });
    }
    // fio que segue o dedo
    if (this.dedo && this.atual >= 0 && this.fase === 'ativa') {
      const a = this.estrelas[this.atual];
      ln.moveTo(a.x, a.y).lineTo(this.dedo.x, this.dedo.y).stroke({ width: 2, color: this.corLinha, alpha: 0.55 });
    }

    // anel pulsando na estrela escolhida (de onde a próxima linha sai)
    this.anel.clear();
    if (this.atual >= 0 && this.fase === 'ativa') {
      const a = this.estrelas[this.atual];
      const p = (t * 1.6) % 1;
      this.anel.circle(a.x, a.y, 10 + p * 10).stroke({ width: 2, color: this.corLinha, alpha: 0.9 * (1 - p) });
    }
  }
}
