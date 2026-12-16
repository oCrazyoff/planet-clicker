import { Container, Sprite, Texture } from 'pixi.js';
import { rand } from './util';

/**
 * Nebulosas que surgem e somem devagar no fundo.
 *
 * As formas são geradas por ruído (fbm com distorção) num canvas pequeno, uma variação por vez,
 * algumas linhas por quadro para não travar o celular. Cada variação tem duas camadas em tons de
 * cinza (o "corpo" difuso e o "núcleo" com filamentos), coloridas por tint com as cores do planeta,
 * somadas ao fundo (blend add) e com borda que some no transparente: ficam parecendo gás, não imagem.
 */

const VARIACOES = 6;
/** Tempo máximo (ms) gasto gerando textura por quadro: o jogo continua liso enquanto elas ficam prontas. */
const ORCAMENTO_MS = 3;

/**
 * Resolução das texturas conforme a tela. Antes era fixa em 160 px e uma nebulosa grande chegava a ser
 * ampliada 12x (ficava borrada). Agora a maior nebulosa amplia ~3-4x no máximo, com oitavas extras de
 * ruído para os filamentos continuarem finos. Telas pequenas usam menos, para poupar memória.
 */
export function resolucaoNebulosa(pixelsDaTela: number): number {
  if (pixelsDaTela >= 1500) return 512;
  if (pixelsDaTela >= 900) return 384;
  return 256;
}

// ---------- Ruído ----------

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h & 0xffff) / 0xffff;
}

function ruido(x: number, y: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s);
  const b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s);
  const d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, s: number, oit = 5): number {
  let v = 0;
  let amp = 0.5;
  let tot = 0;
  for (let i = 0; i < oit; i++) {
    v += amp * ruido(x, y, s + i * 17);
    tot += amp;
    x = x * 2.03 + 11.7;
    y = y * 2.03 - 5.3;
    amp *= 0.5;
  }
  return v / tot;
}

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- Geração aos poucos ----------

interface Variacao {
  corpo: Texture;
  nucleo: Texture;
}

class Gerador {
  private y = 0;
  private corpo: ImageData;
  private nucleo: ImageData;
  /** mais resolução = mais oitavas de detalhe (senão os pixels extras só mostrariam o mesmo borrão) */
  private oit: number;
  private s = Math.floor(Math.random() * 100000);
  // forma: alongamento e direção, para não ficarem todas redondas
  private esticar = rand(1, 1.9);
  private ang = rand(0, Math.PI);
  private freq = rand(1.4, 2.2);

  constructor(private readonly N: number) {
    this.corpo = new ImageData(N, N);
    this.nucleo = new ImageData(N, N);
    this.oit = N >= 448 ? 7 : N >= 320 ? 6 : 5;
  }

  /** Gera linhas até gastar o orçamento de tempo; devolve a variação pronta quando termina. */
  passo(orcamentoMs: number): Variacao | null {
    const { s, freq, N, oit } = this;
    const ca = Math.cos(this.ang);
    const sa = Math.sin(this.ang);
    const ini = performance.now();
    let py = this.y;
    for (; py < N && (py === this.y || performance.now() - ini < orcamentoMs); py++) {
      for (let px = 0; px < N; px++) {
        const ux = (px + 0.5) / N * 2 - 1;
        const uy = (py + 0.5) / N * 2 - 1;
        const x = ux * freq;
        const y = uy * freq;
        // distorção em duas etapas: dá o aspecto de gás se espalhando
        const qx = fbm(x, y, s, 4);
        const qy = fbm(x + 5.2, y + 1.3, s, 4);
        const wx = x + 2.6 * qx;
        const wy = y + 2.6 * qy;
        const d = fbm(wx, wy, s + 7, oit);
        // contorno irregular: raio elíptico + ruído
        const rx = (ux * ca + uy * sa) / this.esticar;
        const ry = -ux * sa + uy * ca;
        const r = Math.hypot(rx, ry) * 1.25 + (qx - 0.5) * 0.9;
        const borda = suave(1, 0.15, r) * suave(1, 0.82, Math.hypot(ux, uy));
        // faixas de poeira escura (ruído "ridged")
        const rid = 1 - Math.abs(2 * fbm(wx * 1.7 + 3, wy * 1.7, s + 31, oit - 1) - 1);
        const poeira = 1 - 0.6 * suave(0.72, 0.95, rid);
        const corpo = Math.min(1, Math.pow(d, 1.7) * 2.2 * borda * poeira);
        // núcleo: partes mais densas + filamentos finos e brilhantes
        const fil = Math.pow(1 - Math.abs(2 * d - 1.05), 9);
        const nucleo = Math.min(1, (Math.pow(d, 4) * 5 + fil * 0.7) * borda * borda * poeira);
        const i = (py * N + px) * 4;
        const a1 = Math.round(corpo * 255);
        const a2 = Math.round(nucleo * 255);
        this.corpo.data[i] = this.corpo.data[i + 1] = this.corpo.data[i + 2] = 255;
        this.corpo.data[i + 3] = a1;
        this.nucleo.data[i] = this.nucleo.data[i + 1] = this.nucleo.data[i + 2] = 255;
        this.nucleo.data[i + 3] = a2;
      }
    }
    this.y = py;
    if (this.y < N) return null;
    return { corpo: paraTextura(this.corpo), nucleo: paraTextura(this.nucleo) };
  }
}

function paraTextura(img: ImageData): Texture {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d')!.putImageData(img, 0, 0);
  return Texture.from(c);
}

// ---------- Nebulosas vivas ----------

interface Nebulosa {
  c: Container;
  corpo: Sprite;
  nucleo: Sprite;
  /** posição relativa à tela (0..1), para sobreviver a redimensionamentos */
  rx: number;
  ry: number;
  vx: number;
  idade: number;
  entrada: number;
  vida: number;
  saida: number;
  forca: number;
  giro: number;
  fase: number;
}

/** Mistura duas cores 0xRRGGBB. */
function misturar(a: number, b: number, t: number): number {
  const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t;
  const g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t;
  const bl = (a & 255) * (1 - t) + (b & 255) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** Mesma cor, no brilho máximo (o fundo é muito escuro para servir direto). */
function avivar(c: number): number {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  const k = 235 / Math.max(1, r, g, b);
  return (Math.round(r * k) << 16) | (Math.round(g * k) << 8) | Math.round(b * k);
}

export class Nebulosas {
  readonly container = new Container();
  private variacoes: Variacao[] = [];
  private gerador: Gerador | null = null;
  private res = 256;
  private vivas: Nebulosa[] = [];
  private cores: number[] = [0x6ec8ff, 0x4fd1ff, 0x9a7bff];
  private proxima = 0.6;
  private largura = 1;
  private altura = 1;
  /** Com animações reduzidas: menos nebulosas e sem deriva. */
  reduzido = false;

  /** Cores do planeta + a cor do fundo da tela (levada ao brilho máximo, mantendo o tom). */
  definirCor(cores: number[], fundo?: number): void {
    this.cores = fundo === undefined ? cores : [cores[0], cores[1], avivar(fundo), avivar(fundo)];
    for (const n of this.vivas) this.colorir(n);
  }

  redimensionar(l: number, a: number): void {
    this.largura = l;
    this.altura = a;
    // a resolução das texturas sai do tamanho real da tela (pixels físicos, como o renderizador desenha)
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const res = resolucaoNebulosa(Math.max(l, a) * dpr);
    if (res > this.res || (!this.gerador && !this.variacoes.length)) {
      // tela cresceu (ou primeira vez): refaz as variações na resolução nova; as vivas seguem até sumir
      this.res = res;
      this.variacoes = [];
      this.gerador = new Gerador(res);
    }
  }

  private colorir(n: Nebulosa): void {
    const cs = this.cores;
    const a = cs[Math.floor(Math.random() * cs.length)];
    let b = cs[Math.floor(Math.random() * cs.length)];
    if (b === a) b = cs[(cs.indexOf(a) + 1) % cs.length];
    n.corpo.tint = a;
    // núcleo um pouco mais claro: dá a sensação de gás iluminado por dentro
    n.nucleo.tint = misturar(b, 0xffffff, 0.3);
  }

  private maximo(): number {
    if (this.reduzido) return 2;
    return this.largura > 900 ? 4 : 3;
  }

  private criar(): void {
    const v = this.variacoes[Math.floor(Math.random() * this.variacoes.length)];
    const c = new Container();
    const corpo = new Sprite(v.corpo);
    const nucleo = new Sprite(v.nucleo);
    for (const s of [corpo, nucleo]) {
      s.anchor.set(0.5);
      s.blendMode = 'add';
      c.addChild(s);
    }
    // núcleo levemente deslocado e girado: as camadas não ficam "carimbadas" uma sobre a outra
    nucleo.rotation = rand(-0.25, 0.25);
    const desloc = v.corpo.width * 0.04;
    nucleo.position.set(rand(-desloc, desloc), rand(-desloc, desloc));
    const maior = Math.max(this.largura, this.altura);
    const tam = rand(0.35, 1.05) * maior;
    const n0 = v.corpo.width;
    c.scale.set((tam / n0) * (Math.random() < 0.5 ? -1 : 1), tam / n0);
    c.rotation = rand(0, Math.PI * 2);
    c.alpha = 0;

    // escolhe o lugar mais longe das que já estão na tela
    let melhor = { x: 0.5, y: 0.5, d: -1 };
    for (let i = 0; i < 6; i++) {
      const x = rand(-0.05, 1.05);
      const y = rand(-0.05, 1.05);
      let d = 9;
      for (const o of this.vivas) d = Math.min(d, Math.hypot(o.rx - x, o.ry - y));
      if (d > melhor.d) melhor = { x, y, d };
    }

    const n: Nebulosa = {
      c,
      corpo,
      nucleo,
      rx: melhor.x,
      ry: melhor.y,
      vx: this.reduzido ? 0 : -rand(1.5, 4.5),
      idade: 0,
      entrada: rand(7, 12),
      vida: rand(25, 55),
      saida: rand(9, 14),
      // as maiores ficam mais fracas, para não lavar a tela
      forca: rand(0.75, 1.05) * (1.15 - (tam / maior) * 0.45),
      giro: rand(-0.006, 0.006),
      fase: rand(0, 6.28),
    };
    this.colorir(n);
    this.container.addChild(c);
    this.vivas.push(n);
  }

  update(dt: number, t: number, warp: number): void {
    // gera as variações aos poucos, sem travar o quadro
    if (this.gerador) {
      const pronta = this.gerador.passo(this.reduzido ? ORCAMENTO_MS / 2 : ORCAMENTO_MS);
      if (pronta) {
        this.variacoes.push(pronta);
        this.gerador = this.variacoes.length < VARIACOES ? new Gerador(this.res) : null;
      }
    }

    if (this.variacoes.length) {
      this.proxima -= dt;
      if (this.proxima <= 0 && this.vivas.length < this.maximo()) {
        this.criar();
        // as primeiras chegam logo; depois, de tempos em tempos
        this.proxima = this.vivas.length < 2 ? rand(1.5, 3) : rand(6, 16);
      }
    }

    for (let i = this.vivas.length - 1; i >= 0; i--) {
      const n = this.vivas[i];
      n.idade += dt;
      const fimVida = n.entrada + n.vida;
      let a: number;
      if (n.idade < n.entrada) a = suave(0, 1, n.idade / n.entrada);
      else if (n.idade < fimVida) a = 1;
      else a = 1 - suave(0, 1, (n.idade - fimVida) / n.saida);
      if (n.idade > fimVida + n.saida) {
        n.c.destroy({ children: true });
        this.vivas.splice(i, 1);
        continue;
      }
      n.rx += (n.vx * (1 + warp * 40) * dt) / this.largura;
      n.c.position.set(n.rx * this.largura, n.ry * this.altura);
      n.c.rotation += n.giro * dt;
      // "respira" devagar: o núcleo pulsa um pouco
      const resp = 0.85 + 0.15 * Math.sin(t * 0.25 + n.fase);
      n.c.alpha = a * n.forca;
      n.corpo.alpha = 0.42;
      n.nucleo.alpha = 0.65 * resp;
    }
  }
}
