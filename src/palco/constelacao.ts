/**
 * Evento da constelação: um desenho de estrelas aparece num canto livre da tela (longe do planeta
 * e dos itens) e o jogador liga as estrelas (tocando ou arrastando o dedo de uma para a outra).
 * A interface some enquanto ela está no céu, então a tela toda vale. Se mesmo assim não houver
 * canto livre (tela muito pequena), ela aparece no meio, sobre um painel escuro.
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
/** No celular o dedo cobre mais: área de toque maior. */
const RAIO_TOQUE_MOBILE = 40;

interface Lugar {
  cx: number;
  cy: number;
  l: number;
  a: number;
  ang: number;
  espelho: boolean;
  /** Desenha o painel escuro atrás (quando fica por cima do planeta e dos itens). */
  painel: boolean;
}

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
  /** Retângulo da tela onde ela pode aparecer (a interface some enquanto ela está no céu). */
  area(): { x0: number; x1: number; y0: number; y1: number };
  planeta(): { x: number; y: number; r: number };
  /** Círculos ocupados pelo planeta, pelos itens em órbita e pela estrela da Dyson (px de tela). */
  ocupado(): { x: number; y: number; r: number }[];
  mobile(): boolean;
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
  /** Painel escuro atrás do desenho quando ele aparece por cima do planeta. */
  private painel = new Graphics();
  private raioToque = RAIO_TOQUE;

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
    this.painel.eventMode = 'none';
    this.container.addChild(this.painel, this.linhasGuia, this.linhas, this.anel, this.estrelasC, this.rotulo);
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
    const { cx, cy, l, a, ang, espelho, painel } = lugar;
    this.raioToque = this.ctx.mobile() ? RAIO_TOQUE_MOBILE : RAIO_TOQUE;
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
    this.desenharPainel(painel);
    this.rotulo.alpha = 0;
    this.t = 0;
    this.fim = DURACAO_CONSTELACAO;
    this.fase = 'ativa';
    this.container.alpha = 1;
    this.container.visible = true;
    this.atualizarHitArea();
    return true;
  }

  /**
   * Escolhe onde desenhar. Primeiro procura um canto livre (sem planeta, itens ou estrela da Dyson
   * por baixo), preferindo os mais longe do planeta; se não houver, desenha no meio da área,
   * por cima de tudo, com um painel escuro atrás.
   */
  private escolherLugar(molde: Molde): Lugar | null {
    // no celular é sempre um "modal" no meio da tela, grande e fácil de achar
    if (this.ctx.mobile()) return this.lugarCentral(molde, true);
    return this.lugarNoCanto(molde) ?? this.lugarCentral(molde, false);
  }

  private medidas(molde: Molde, lado: number): { l: number; a: number } {
    return molde.prop >= 1 ? { l: lado, a: lado / molde.prop } : { l: lado * molde.prop, a: lado };
  }

  private lugarNoCanto(molde: Molde): Lugar | null {
    const ar = this.ctx.area();
    const zonas = this.ctx.ocupado();
    const pl = this.ctx.planeta();
    const W = ar.x1 - ar.x0;
    const margem = 22;
    for (let tamanho = 1; tamanho >= 0.6; tamanho -= 0.08) {
      // no celular o desenho ocupa boa parte da largura, para as estrelas ficarem fáceis de tocar
      const lado = (this.ctx.mobile() ? Math.min(W * 0.62, 260) : Math.min(Math.max(W * 0.3, 150), 230)) * tamanho;
      const { l, a } = this.medidas(molde, lado);
      const bons: (Lugar & { d: number })[] = [];
      for (let tent = 0; tent < 160; tent++) {
        const ang = rand(-0.3, 0.3);
        const espelho = Math.random() < 0.5;
        const cx = rand(ar.x0, ar.x1);
        const cy = rand(ar.y0, ar.y1);
        const pts = this.posicoes(molde, cx, cy, l, a, ang, espelho);
        // dentro da área (o rótulo fica em cima do desenho)
        const topo = Math.min(...pts.map((p) => p[1]));
        if (topo - 26 < ar.y0) continue;
        if (pts.some(([x, y]) => x < ar.x0 + margem || x > ar.x1 - margem || y > ar.y1 - margem)) continue;
        // nada ocupado por baixo: estrelas, linhas e o rótulo
        const livre = zonas.every(
          (z) =>
            pts.every(([x, y]) => Math.hypot(x - z.x, y - z.y) > z.r + 18) &&
            molde.arestas.every(([i, j]) => distSegmento(z.x, z.y, pts[i], pts[j]) > z.r + 6) &&
            Math.hypot(cx - z.x, topo - 18 - z.y) > z.r + 20,
        );
        if (!livre) continue;
        bons.push({ cx, cy, l, a, ang, espelho, painel: false, d: Math.hypot(cx - pl.x, cy - pl.y) });
      }
      if (bons.length) {
        // os mais afastados do planeta são os cantos; sorteia entre eles para variar o lugar
        bons.sort((p, q) => q.d - p.d);
        return bons[Math.floor(Math.random() * Math.min(bons.length, 1 + Math.floor(bons.length * 0.25)))];
      }
    }
    return null;
  }

  private lugarCentral(molde: Molde, meioDaTela: boolean): Lugar | null {
    const ar = this.ctx.area();
    const pl = this.ctx.planeta();
    // no meio da tela (celular) ou centrado no planeta, o maior possível (com espaço para o rótulo)
    const cx = meioDaTela ? (ar.x0 + ar.x1) / 2 : Math.max(ar.x0 + 60, Math.min(ar.x1 - 60, pl.x));
    const meiaL = Math.min(cx - ar.x0, ar.x1 - cx) - 30;
    // rótulo em cima (~36 px) e um respiro embaixo
    const altLivre = Math.min(ar.y1 - ar.y0 - 54, meioDaTela ? 320 : Infinity);
    if (meiaL < 60 || altLivre < 80) return null;
    let lado = Math.min(300, meiaL * 2 * 0.95, molde.prop >= 1 ? meiaL * 2 : altLivre);
    let { l, a } = this.medidas(molde, lado);
    if (a > altLivre) {
      lado *= altLivre / a;
      ({ l, a } = this.medidas(molde, lado));
    }
    if (l > meiaL * 2) {
      lado *= (meiaL * 2) / l;
      ({ l, a } = this.medidas(molde, lado));
    }
    // levemente abaixo do centro da área para caber o rótulo em cima
    const cy = Math.max(ar.y0 + 38 + a / 2, Math.min(ar.y1 - 16 - a / 2, (ar.y0 + ar.y1) / 2 + 12));
    return { cx, cy, l, a, ang: rand(-0.12, 0.12), espelho: Math.random() < 0.5, painel: true };
  }

  /** Painel escuro arredondado atrás do desenho (só quando ele fica por cima do planeta). */
  private desenharPainel(mostrar: boolean): void {
    this.painel.clear();
    if (!mostrar || !this.estrelas.length) return;
    const ar = this.ctx.area();
    const xs = this.estrelas.map((e) => e.x);
    const ys = this.estrelas.map((e) => e.y);
    // largura mínima de um cartão, mesmo para desenhos altos e finos
    const meio = this.centro.x;
    const x0 = Math.max(ar.x0, Math.min(Math.min(...xs) - 30, meio - 140));
    const x1 = Math.min(ar.x1, Math.max(Math.max(...xs) + 30, meio + 140));
    const y0 = Math.max(ar.y0 - 6, Math.min(...ys) - 50);
    const y1 = Math.min(ar.y1 + 4, Math.max(...ys) + 26);
    this.painel
      .roundRect(x0, y0, x1 - x0, y1 - y0, 22)
      .fill({ color: 0x070a16, alpha: 0.86 })
      .stroke({ width: 1.5, color: this.corLinha, alpha: 0.35 });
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
        this.fase === 'ativa' && est.some((e) => Math.hypot(e.x - x, e.y - y) < this.raioToque),
    };
  }

  private estrelaPerto(x: number, y: number): number {
    let melhor = -1;
    let dMelhor = this.raioToque;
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
    this.painel.clear();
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
