import { Application, Circle, Container, Graphics, Point, Sprite, type FederatedPointerEvent } from 'pixi.js';
import gsap from 'gsap';
import type { Jogo } from '../core/jogo';
import { planetaDef } from '../data/planetas';
import { fmt } from '../core/formatar';
import { Fundo } from './fundo';
import { PlanetaVisual } from './planeta';
import { Particulas } from './particulas';
import { Numeros } from './numeros';
import { ItensCena } from './itensCena';
import { desenharMeteoro, desenharOvni } from './desenhos';
import { Constelacao } from './constelacao';
import { EtAtirador, type AlvoEt } from './et';
import { FRAG_AURORA, FRAG_BURACO } from './shaders';
import { criarMeshShader, hexParaNum, rand, texturaBrilho } from './util';
import { EFEITO_AURORA_POR_ID, QTD_FRAGMENTOS, type EfeitoAurora } from '../data/aurora';
import { sons, type NomeSom } from '../audio/sons';
import type { RecompensaOvni } from '../core/eventos';
import { nivel } from '../core/estado';
import { CPS_SEGURAR } from '../data/prestigio';

export const LARGURA_LOJA = 400;
export const BREAK_MOBILE = 820;

interface Ovni {
  c: ReturnType<typeof desenharOvni>;
  t: number;
  dur: number;
  y0: number;
  pequeno: boolean;
  dir: 1 | -1;
}

interface Meteoro {
  c: ReturnType<typeof desenharMeteoro>;
  x: number;
  y: number;
  /** Velocidade em px/s de tela. */
  vel: number;
  /** Segundos até aparecer. */
  espera: number;
  giro: number;
  /** Já foi mirado por um canhão (o laser está a caminho). */
  mirado: boolean;
}

interface Fragmento {
  c: Container;
  x: number;
  y: number;
  vel: number;
  fase: number;
  /** Segundos até aparecer. */
  espera: number;
  vida: number;
}

/** Cores da aurora: base e topo das cortinas. */
const CORES_AURORA = {
  misterio: [0x6fe7ff, 0xc27bff],
  boa: [0x5dffb0, 0x22d38a],
  ruim: [0xff4a3d, 0xc0175a],
} as const;

function rgb(n: number): [number, number, number] {
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Ângulo equivalente a `alvo` mais perto de `atual` (gira pelo caminho curto). */
function girarPara(atual: number, alvo: number): number {
  let d = (alvo - atual) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return atual + d;
}

export class Palco {
  app = new Application();
  private jogo!: Jogo;
  private fundo = new Fundo();
  private mundo = new Container();
  /** Segura o planeta (transições); dentro dele o planeta "aperta" ao clicar. */
  private suporte = new Container();
  private planeta = new PlanetaVisual();
  private cena = new Container();
  private particulas = new Particulas(700);
  private particulasTela = new Particulas(300);
  private numeros = new Numeros();
  /** Números dos cliques (ganho e crítico): ficam por baixo do cartão da constelação. */
  private numerosClique = new Numeros();
  private camadaOvni = new Container();
  private itens!: ItensCena;
  private rachadura = new Graphics();
  private segmentosRachadura: number[][] = [];
  private nivelRachadura = 0;
  private buraco = criarMeshShader(300, FRAG_BURACO, {
    uTime: { value: 0, type: 'f32' },
    uTamanho: { value: 0, type: 'f32' },
    uAlpha: { value: 1, type: 'f32' },
  });
  private veu = new Graphics();
  private aurora = criarMeshShader(100, FRAG_AURORA, {
    uTime: { value: 0, type: 'f32' },
    uAlpha: { value: 0, type: 'f32' },
    uAspecto: { value: 2, type: 'f32' },
    uCorA: { value: new Float32Array(rgb(CORES_AURORA.misterio[0])), type: 'vec3<f32>' },
    uCorB: { value: new Float32Array(rgb(CORES_AURORA.misterio[1])), type: 'vec3<f32>' },
  });
  /** Brilho e cores atuais da aurora (animados pelo gsap). */
  private auroraVis = { alpha: 0, a: rgb(CORES_AURORA.misterio[0]), b: rgb(CORES_AURORA.misterio[1]) };
  private camadaFragmentos = new Container();
  private fragmentos: Fragmento[] = [];
  private ovnis: Ovni[] = [];
  /** ET do Raio Trator: derruba os OVNIs com a pistolinha. */
  private et!: EtAtirador<Ovni>;
  /** A última leva de OVNIs é uma onda (frota)? */
  private ondaOvni = false;
  private camadaMeteoros = new Container();
  private meteoros: Meteoro[] = [];
  private chuva = { total: 0, atingidos: 0, timerCanhao: 0 };
  /** Parte da tela onde o espaço aparece (sem o HUD em cima e sem a loja ao lado). */
  private areaVisivel = { x0: 0, x1: 0, y0: 0 };
  /** Fim da área livre embaixo (acima da gaveta da loja no celular). */
  private baseVisivel = 0;
  private constelacao!: Constelacao;

  private t = 0;
  private tremor = 0;
  private tremorContinuo = 0;
  private centro = { x: 0, y: 0 };
  private escala = 1;
  private ultimoPonteiro: Point | null = null;
  private animando = false;
  private modoHorizonte = false;
  private velocidadeBuraco = 1;
  private planetaAtual = 0;
  private corVeu = 0x000000;

  async iniciar(host: HTMLElement, jogo: Jogo): Promise<void> {
    this.jogo = jogo;
    await this.app.init({
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: true,
      preference: 'webgl',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    host.appendChild(this.app.canvas);

    this.cena.sortableChildren = true;
    this.suporte.addChild(this.planeta.container);
    this.suporte.zIndex = 0;
    this.particulas.container.zIndex = 20;
    this.rachadura.zIndex = 15;
    this.cena.addChild(this.suporte, this.particulas.container, this.rachadura);
    this.mundo.addChild(this.cena);
    this.buraco.mesh.visible = false;
    this.veu.alpha = 0;
    this.veu.eventMode = 'none';

    this.constelacao = new Constelacao({
      // durante a constelação a interface inteira some (HUD, loja, botões), então vale a tela toda
      area: () => {
        const { width: W, height: H } = this.app.screen;
        return { x0: 12, x1: W - 12, y0: 30, y1: H - 16 };
      },
      planeta: () => ({ ...this.centro, r: this.escala * 100 }),
      ocupado: () =>
        this.itens.ocupado().map((z) => ({ x: this.centro.x + z.x * this.escala, y: this.centro.y + z.y * this.escala, r: z.r * this.escala })),
      mobile: () => this.app.screen.width < BREAK_MOBILE,
      cor: () => hexParaNum(planetaDef(this.jogo.estado.planeta).corDestaque),
      reduzido: () => this.reduzido(),
      ligou: (x, y, n, total) => {
        sons.destravar();
        sons.tocar('estrela', { pitch: 1 + (n / total) * 0.9 });
        this.particulasTela.emitir(x, y, {
          qtd: this.reduzido() ? 5 : 12, cor: [0xffffff, hexParaNum(planetaDef(this.jogo.estado.planeta).corDestaque)],
          velocidade: [30, 110], vida: [0.3, 0.7], tamanho: [1.5, 3.5], brilho: true,
        });
      },
      completou: (x, y, estrelas, nome) => {
        const r = this.jogo.completarConstelacao(estrelas.length, nome);
        sons.tocar('constelacao');
        const cor = hexParaNum(planetaDef(this.jogo.estado.planeta).corDestaque);
        for (const e of estrelas) {
          this.particulasTela.emitir(e.x, e.y, {
            qtd: this.reduzido() ? 6 : 16, cor: [0xffffff, 0xffe066, cor], velocidade: [40, 180], vida: [0.5, 1.1], tamanho: [2, 4.5], brilho: true,
          });
        }
        const texto =
          r.tipo === 'energia' ? `+${fmt(r.valor)} energia` : r.tipo === 'producao' ? `Produção ×${r.mult}!` : `Clique ×${r.mult}!`;
        const W = this.app.screen.width;
        const xm = Math.max(110, Math.min(W - 110, x));
        this.numeros.mostrar(xm, y, texto, { cor: 0xffe066, escala: 1.3, vida: 2 });
      },
      terminou: () => this.jogo.constelacaoTerminou(),
    });
    this.aurora.mesh.visible = false;
    this.aurora.mesh.blendMode = 'add';
    this.aurora.mesh.eventMode = 'none';

    this.et = new EtAtirador<Ovni>(this.particulasTela, (o) => {
      if (this.ovnis.includes(o)) this.capturarOvni(o);
    });

    this.app.stage.addChild(
      this.fundo.container,
      this.aurora.mesh,
      this.buraco.mesh,
      this.mundo,
      this.numerosClique.container,
      // por cima do planeta, dos itens e dos números dos cliques, para nunca ficar escondida
      this.constelacao.container,
      this.camadaOvni,
      this.et.container,
      this.camadaMeteoros,
      this.camadaFragmentos,
      this.particulasTela.container,
      this.numeros.container,
      this.veu,
    );

    this.itens = new ItensCena(this.cena, {
      particulas: this.particulas,
      tremer: (n) => this.tremer(n),
      apertarPlaneta: (f) => this.apertar(f),
      som: (n, o) => sons.tocar(n, o),
      reduzido: () => this.reduzido(),
    });

    this.gerarRachadura();
    this.definirPlaneta(jogo.estado.planeta);
    this.itens.sincronizar(jogo.estado.itens);

    this.planeta.container.on('pointerdown', (e: FederatedPointerEvent) => {
      sons.destravar();
      this.ultimoPonteiro = e.global.clone();
      this.jogo.clicar(false);
      this.segurando = { pos: e.global.clone(), t: 0, acum: 0 };
    });
    // Dedo Incansável: segurar o planeta continua clicando
    this.planeta.container.on('globalpointermove', (e: FederatedPointerEvent) => {
      if (this.segurando) this.segurando.pos = e.global.clone();
    });
    const soltar = () => (this.segurando = null);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);
    addEventListener('blur', soltar);

    this.ligarEventos();
    this.app.renderer.on('resize', () => this.layout());
    this.layout();
    this.app.ticker.add((tk) => this.update(Math.min(tk.deltaMS / 1000, 0.1)));

    if (jogo.estado.noHorizonte) this.entrarHorizonte(false);
  }

  private segurando: { pos: Point; t: number; acum: number } | null = null;

  private atualizarSegurar(dt: number): void {
    const s = this.segurando;
    const cps = CPS_SEGURAR[nivel(this.jogo.estado, 'segurar')];
    if (!s || !cps || this.modoHorizonte || this.animando) return;
    s.t += dt;
    if (s.t < 0.3) return;
    s.acum += dt * cps;
    for (let n = 0; s.acum >= 1 && n < 5; n++) {
      s.acum -= 1;
      this.ultimoPonteiro = new Point(s.pos.x + rand(-14, 14), s.pos.y + rand(-14, 14));
      this.jogo.clicar(false);
    }
  }

  private reduzido(): boolean {
    return this.jogo.estado.opcoes.reduzirAnimacoes;
  }

  // ---------- Layout ----------

  /** Altura que a gaveta da loja ocupa embaixo da tela no celular. */
  private gaveta = 0;

  /** Chamado pela interface quando a gaveta abre, fecha ou muda de tamanho. */
  definirGaveta(px: number): void {
    if (Math.abs(px - this.gaveta) < 0.5) return;
    this.gaveta = px;
    this.layout();
  }

  layout(): void {
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    const mobile = W < BREAK_MOBILE;
    let R: number;
    // a cena (com itens em órbita) ocupa ~2.2 raios para cada lado
    if (mobile) {
      const topo = 178;
      this.areaVisivel = { x0: 0, x1: W, y0: topo };
      const base = H - (this.gaveta || H * 0.44) - 6;
      this.baseVisivel = base;
      this.centro = { x: W / 2, y: (topo + base) / 2 + 6 };
      // no celular as órbitas podem passar um pouco da borda: o planeta é o que importa
      R = Math.max(40, Math.min((base - topo) / 3.6, W / 3.9));
    } else {
      const area = W - LARGURA_LOJA;
      const topo = 215;
      this.areaVisivel = { x0: 0, x1: area, y0: topo - 40 };
      const base = H - 20;
      this.baseVisivel = base;
      this.centro = { x: area / 2, y: (topo + base) / 2 };
      R = Math.max(60, Math.min((base - topo) / 4.3, area / 4.8));
    }
    this.escala = R / 100;
    this.mundo.position.set(this.centro.x, this.centro.y);
    this.mundo.scale.set(this.escala);
    this.fundo.redimensionar(W, H);
    // a estrela da Dyson fica num canto, em coordenadas de tela
    const sx = mobile ? W * 0.12 : Math.max(70, this.centro.x - (W - LARGURA_LOJA) * 0.36);
    const sy = mobile ? H * 0.07 : H * 0.22;
    this.itens.definirPosDyson((sx - this.centro.x) / this.escala, (sy - this.centro.y) / this.escala);
    this.veu.clear().rect(0, 0, W, H).fill(this.corVeu);
    if (this.modoHorizonte) this.posicionarBuracoHorizonte();
    // a aurora ocupa o céu de cima até um pouco acima do planeta
    const { x0, x1 } = this.areaVisivel;
    const larg = x1 - x0;
    const alt = Math.max(160, this.centro.y - (mobile ? 10 : 30));
    this.aurora.mesh.position.set(x0 + larg / 2, alt / 2);
    this.aurora.mesh.scale.set(larg / 200, alt / 200);
    this.aurora.u.uAspecto = larg / alt;
  }

  /** Posição do planeta na tela (para a interface). */
  centroTela(): { x: number; y: number; raio: number } {
    return { ...this.centro, raio: this.escala * 100 };
  }

  // ---------- Eventos do jogo ----------

  private ligarEventos(): void {
    const ev = this.jogo.eventos;
    ev.on('clique', (r) => {
      if (this.modoHorizonte) return;
      let pos: Point;
      if (!r.auto && this.ultimoPonteiro) {
        pos = this.ultimoPonteiro;
        this.ultimoPonteiro = null;
      } else {
        const p = this.itens.pontoLuva();
        pos = this.mundo.toGlobal(new Point(p.x, p.y));
      }
      const local = this.mundo.toLocal(pos);
      if (!r.auto) {
        this.apertar(r.critico ? 0.1 : 0.06);
        sons.tocar(r.critico ? 'critico' : 'clique', { pitch: rand(0.92, 1.08) * (1 + (r.combo - 1) * 0.25) });
      } else {
        sons.tocar('clique', { pitch: rand(1.3, 1.5), volume: 0.35 });
      }
      const cor = hexParaNum(planetaDef(this.jogo.estado.planeta).corDestaque);
      this.particulas.emitir(local.x, local.y, {
        qtd: r.critico ? 22 : r.auto ? 3 : 8,
        cor: r.critico ? [0xffc857, 0xffffff, 0xff8a1f] : [cor, 0xffffff],
        velocidade: r.critico ? [80, 260] : [40, 150],
        vida: [0.3, 0.7],
        tamanho: r.critico ? [2, 5] : [1.5, 3.5],
        brilho: true,
      });
      if (r.critico) {
        this.numerosClique.mostrar(pos.x, pos.y - 10, `+${fmt(r.valor)}!`, { cor: 0xffc857, escala: 1.6, vida: 1.4 });
        this.tremer(6);
      } else {
        this.numerosClique.mostrar(pos.x, pos.y - 10, `+${fmt(r.valor)}`, { escala: r.auto ? 0.7 : 1, cor: r.auto ? 0xcfe3ff : 0xffffff });
      }
      this.itens.aoClicar();
    });

    ev.on('compraItem', ({ auto }) => {
      if (!auto) sons.tocar('compra');
      this.itens.sincronizar(this.jogo.estado.itens);
    });
    ev.on('compraUpgrade', ({ auto }) => {
      sons.tocar(auto ? 'compra' : 'upgrade');
      this.particulas.emitir(0, 0, { qtd: 30, cor: [0xffc857, 0xffffff], velocidade: [120, 260], vida: [0.4, 0.9], tamanho: [2, 4], brilho: true });
    });
    ev.on('conquista', () => sons.tocar('conquista'));
    ev.on('compraNo', () => sons.tocar('no'));
    ev.on('planeta', ({ indice }) => {
      if (this.animando || this.modoHorizonte) return;
      this.transicaoPlaneta(indice);
    });
    ev.on('ovni', ({ frota }) => this.soltarOvni(frota));
    ev.on('chuva', ({ qtd }) => this.comecarChuva(qtd));
    ev.on('constelacao', () => {
      // fora do planeta, no meio de uma animação ou com a aba escondida, não aparece
      if (this.modoHorizonte || this.animando || document.hidden) {
        this.jogo.constelacaoTerminou();
        return;
      }
      // sem espaço livre no céu agora: tenta de novo daqui a pouco
      if (!this.constelacao.mostrar()) {
        this.jogo.constelacaoAdiada();
        return;
      }
      sons.tocar('estrela', { pitch: 0.8, volume: 0.6 });
    });
    ev.on('aurora', () => this.mostrarAurora());
    ev.on('auroraResultado', ({ efeito, bom }) => this.revelarAurora(efeito, bom));
    ev.on('auroraPulso', ({ perda }) => this.pulsoAurora(perda));
    ev.on('auroraFim', () => this.esconderAurora());
  }

  // ---------- Aurora boreal ----------

  private mudarCoresAurora(cores: readonly [number, number], dur: number): void {
    const v = this.auroraVis;
    const alvoA = rgb(cores[0]);
    const alvoB = rgb(cores[1]);
    gsap.killTweensOf(v.a);
    gsap.killTweensOf(v.b);
    gsap.to(v.a, { 0: alvoA[0], 1: alvoA[1], 2: alvoA[2], duration: dur, ease: 'power2.out' });
    gsap.to(v.b, { 0: alvoB[0], 1: alvoB[1], 2: alvoB[2], duration: dur, ease: 'power2.out' });
  }

  private mostrarAurora(): void {
    // fora do planeta, no meio de uma animação ou com a aba escondida, a aurora não acontece
    if (this.modoHorizonte || this.animando || document.hidden) {
      this.jogo.cancelarAurora();
      return;
    }
    sons.tocar('aurora');
    const v = this.auroraVis;
    v.a = rgb(CORES_AURORA.misterio[0]);
    v.b = rgb(CORES_AURORA.misterio[1]);
    gsap.killTweensOf(v);
    gsap.to(v, { alpha: 1, duration: 2.5, ease: 'power1.inOut' });
  }

  /** A cor da aurora mostra o resultado da aposta: verde é bom, vermelho é ruim. */
  private revelarAurora(efeito: EfeitoAurora, bom: boolean): void {
    const def = EFEITO_AURORA_POR_ID[efeito];
    sons.tocar(bom ? 'auroraBoa' : 'auroraRuim');
    this.mudarCoresAurora(bom ? CORES_AURORA.boa : CORES_AURORA.ruim, 0.9);
    const v = this.auroraVis;
    gsap.killTweensOf(v);
    gsap.timeline().to(v, { alpha: 1.7, duration: 0.25, ease: 'power2.out' }).to(v, { alpha: 1.1, duration: 1.2, ease: 'power2.inOut' });
    const cor = bom ? 0x5dffb0 : 0xff5a4f;
    const { x, y, raio } = this.centroTela();
    this.numeros.mostrar(x, y - raio * 0.35, def.nome, { cor, escala: this.app.screen.width < 440 ? 0.95 : 1.4, vida: 2 });
    // a luz desce da aurora até o planeta
    for (let i = 0; i < 5; i++) {
      this.particulasTela.emitir(rand(this.areaVisivel.x0 + 20, this.areaVisivel.x1 - 20), rand(60, y - raio), {
        qtd: this.reduzido() ? 4 : 10, cor: [cor, 0xffffff], velocidade: [30, 120], vida: [0.6, 1.3], tamanho: [2, 4.5],
        brilho: true, alvo: { x, y, forca: 3 },
      });
    }
    if (!bom) this.tremer(5);
    if (efeito === 'fragmentos') this.soltarFragmentos();
  }

  private pulsoAurora(perda: number): void {
    if (this.modoHorizonte) return;
    sons.tocar('impacto', { volume: 0.45 });
    this.tremer(4);
    this.apertar(0.05);
    const v = this.auroraVis;
    gsap.killTweensOf(v);
    gsap.timeline().to(v, { alpha: 1.8, duration: 0.12 }).to(v, { alpha: 1.1, duration: 0.6 });
    this.particulas.emitir(0, 0, {
      qtd: this.reduzido() ? 10 : 26, cor: [0xff5a4f, 0xff2e88, 0xffffff], velocidade: [80, 240], vida: [0.3, 0.8], tamanho: [1.5, 4], brilho: true,
    });
    if (perda > 0) {
      const { x, y, raio } = this.centroTela();
      this.numeros.mostrar(x, y - raio * 0.4, `-${fmt(perda)}`, { cor: 0xff5a4f, escala: 1.2, vida: 1.3 });
    }
  }

  private esconderAurora(): void {
    const v = this.auroraVis;
    gsap.killTweensOf(v);
    gsap.to(v, { alpha: 0, duration: 2.2, ease: 'power1.inOut' });
    for (const f of this.fragmentos) f.vida = Math.min(f.vida, 0.6);
  }

  private limparAurora(): void {
    gsap.killTweensOf(this.auroraVis);
    this.auroraVis.alpha = 0;
    for (const f of this.fragmentos) f.c.destroy({ children: true });
    this.fragmentos = [];
  }

  /** Fragmentos de luz: cristais que caem da aurora; cada toque dá energia. */
  private soltarFragmentos(): void {
    const { x0, x1, y0 } = this.areaVisivel;
    const tex = texturaBrilho(64);
    for (let i = 0; i < QTD_FRAGMENTOS; i++) {
      const c = new Container();
      const brilho = new Sprite(tex);
      brilho.anchor.set(0.5);
      brilho.scale.set(0.9);
      brilho.tint = 0x5dffb0;
      brilho.blendMode = 'add';
      const cristal = new Graphics()
        .poly([0, -15, 8, 0, 0, 15, -8, 0]).fill({ color: 0xc8ffe6 }).stroke({ width: 1.5, color: 0x5dffb0 })
        .poly([0, -15, 8, 0, 0, 0]).fill({ color: 0xffffff, alpha: 0.7 });
      c.addChild(brilho, cristal);
      c.hitArea = new Circle(0, 0, 34);
      c.eventMode = 'static';
      c.cursor = 'pointer';
      c.visible = false;
      const f: Fragmento = {
        c,
        x: rand(x0 + 30, x1 - 30),
        y: y0 + rand(-10, 50),
        vel: rand(28, 48),
        fase: rand(0, 6.28),
        espera: (i / QTD_FRAGMENTOS) * 3 + rand(0, 0.3),
        vida: rand(7.5, 8.5),
      };
      c.on('pointerdown', () => {
        sons.destravar();
        this.coletarFragmento(f);
      });
      this.camadaFragmentos.addChild(c);
      this.fragmentos.push(f);
    }
  }

  private coletarFragmento(f: Fragmento): void {
    if (!this.fragmentos.includes(f) || f.espera > 0) return;
    const valor = this.jogo.coletarFragmento();
    sons.tocar('fragmento', { pitch: rand(0.9, 1.2) });
    this.particulasTela.emitir(f.x, f.y, {
      qtd: this.reduzido() ? 8 : 20, cor: [0x5dffb0, 0xc8ffe6, 0xffffff], velocidade: [50, 200], vida: [0.3, 0.8], tamanho: [1.5, 4], brilho: true,
    });
    this.numeros.mostrar(f.x, f.y - 14, `+${fmt(valor)}`, { cor: 0x5dffb0, escala: 1.1 });
    this.removerFragmento(f);
  }

  private removerFragmento(f: Fragmento): void {
    f.c.destroy({ children: true });
    this.fragmentos = this.fragmentos.filter((x) => x !== f);
  }

  private atualizarAurora(dt: number): void {
    const v = this.auroraVis;
    const u = this.aurora.u;
    u.uTime = (u.uTime as number) + dt * (this.reduzido() ? 0.4 : 1);
    u.uAlpha = v.alpha;
    (u.uCorA as Float32Array).set(v.a);
    (u.uCorB as Float32Array).set(v.b);
    this.aurora.mesh.visible = v.alpha > 0.005 && !this.modoHorizonte;
    this.itens.desligados = this.jogo.temBuff('tempestade');

    if (!this.fragmentos.length) return;
    const limite = this.app.screen.height - this.gaveta - 40;
    for (const f of [...this.fragmentos]) {
      if (f.espera > 0) {
        f.espera -= dt;
        continue;
      }
      f.c.visible = true;
      f.vida -= dt;
      if (f.vida <= 0) {
        this.removerFragmento(f);
        continue;
      }
      f.y = Math.min(limite, f.y + f.vel * dt);
      f.fase += dt;
      const x = f.x + Math.sin(f.fase * 1.6) * 14;
      f.c.position.set(x, f.y);
      f.c.rotation = Math.sin(f.fase * 2) * 0.25;
      const pulso = 1 + Math.sin(f.fase * 6) * 0.08;
      f.c.scale.set(pulso);
      f.c.alpha = Math.min(1, f.vida / 0.6, (8.5 - f.vida) * 3 + 0.2);
    }
  }

  // ---------- Efeitos ----------

  tremer(n: number): void {
    if (this.reduzido()) return;
    this.tremor = Math.max(this.tremor, n);
  }

  private apertar(forca = 0.06): void {
    const c = this.planeta.container;
    gsap.killTweensOf(c.scale);
    c.scale.set(1 - forca);
    gsap.to(c.scale, { x: 1, y: 1, duration: 0.35, ease: 'elastic.out(1.2, 0.35)' });
  }

  private definirPlaneta(indice: number): void {
    const def = planetaDef(indice);
    this.planetaAtual = indice;
    this.planeta.definir(def);
    const v = def.visual;
    this.fundo.definirCor([hexParaNum(def.corDestaque), hexParaNum(v.atmosfera), hexParaNum(v.cores[2]), hexParaNum(def.corDestaque)], hexParaNum(def.corFundo));
  }

  private transicaoPlaneta(indice: number): void {
    sons.tocar('planeta');
    if (this.reduzido()) {
      this.definirPlaneta(indice);
      return;
    }
    const s = this.suporte;
    gsap.killTweensOf(s.scale);
    gsap.killTweensOf(this.fundo);
    gsap.timeline()
      .to(this.fundo, { warp: 1, duration: 0.5, ease: 'power2.in' }, 0)
      .to(s.scale, { x: 0.01, y: 0.01, duration: 0.5, ease: 'back.in(2)' }, 0)
      .to(s, { rotation: -0.6, duration: 0.5, ease: 'power2.in' }, 0)
      .call(() => {
        this.definirPlaneta(indice);
        s.rotation = 0.6;
      })
      .to(s.scale, { x: 1, y: 1, duration: 1.1, ease: 'elastic.out(1, 0.5)' })
      .to(s, { rotation: 0, duration: 0.9, ease: 'power2.out' }, '<')
      .to(this.fundo, { warp: 0, duration: 0.8, ease: 'power2.out' }, '<');
  }

  // ---------- Rachadura (aviso de colapso) ----------

  private gerarRachadura(): void {
    const segs: number[][] = [];
    const ramo = (x: number, y: number, ang: number, comp: number, prof: number) => {
      let px = x;
      let py = y;
      const passos = Math.floor(comp / 11);
      for (let i = 0; i < passos; i++) {
        const a = ang + rand(-0.6, 0.6);
        const nx = px + Math.cos(a) * 11;
        const ny = py + Math.sin(a) * 11;
        segs.push([px, py, nx, ny, prof]);
        if (prof < 2 && Math.random() < 0.18) ramo(nx, ny, ang + rand(-1.2, 1.2), comp * 0.4, prof + 1);
        px = nx;
        py = ny;
      }
    };
    ramo(0, 0, -1.2, 70, 0);
    ramo(0, 0, Math.PI / 2 - 0.3, 60, 0);
    this.segmentosRachadura = segs;
    this.rachadura.position.set(232, 10);
  }

  private desenharRachadura(): void {
    const g = this.rachadura;
    g.clear();
    if (this.nivelRachadura <= 0) return;
    const n = Math.ceil(this.segmentosRachadura.length * this.nivelRachadura);
    const pulso = 0.7 + 0.3 * Math.sin(this.t * 3);
    for (let i = 0; i < n; i++) {
      const [x1, y1, x2, y2, prof] = this.segmentosRachadura[i];
      g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: (12 - prof * 3) * pulso, color: 0x9b5de5, alpha: 0.3 });
    }
    for (let i = 0; i < n; i++) {
      const [x1, y1, x2, y2, prof] = this.segmentosRachadura[i];
      g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 2.6 - prof * 0.6, color: 0xf3e8ff, alpha: 0.95 });
    }
    g.circle(0, 0, 13 * pulso).fill({ color: 0x9b5de5, alpha: 0.35 });
    g.circle(0, 0, 6).fill({ color: 0x000000, alpha: 0.9 });
    g.circle(0, 0, 6).stroke({ width: 1.5, color: 0xf3e8ff, alpha: 0.9 });
  }

  // ---------- OVNI ----------

  private soltarOvni(frota: boolean): void {
    if (this.modoHorizonte) {
      this.jogo.ovniTerminou();
      return;
    }
    sons.tocar('ovni');
    const H = this.app.screen.height;
    const qtd = frota ? 6 : 1;
    this.ondaOvni = frota;
    for (let i = 0; i < qtd; i++) {
      const c = desenharOvni();
      const pequeno = frota;
      c.scale.set(pequeno ? 0.75 : 1.3);
      c.rotulo.visible = !pequeno || i === 0;
      c.hitArea = new Circle(0, 0, 40);
      c.eventMode = 'static';
      c.cursor = 'pointer';
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const ovni: Ovni = { c, t: -i * 0.6, dur: pequeno ? 7 : 10, y0: rand(H * 0.12, H * 0.42), pequeno, dir };
      c.visible = false;
      c.on('pointerdown', () => {
        sons.destravar();
        this.capturarOvni(ovni);
      });
      this.camadaOvni.addChild(c);
      this.ovnis.push(ovni);
    }
  }

  private capturarOvni(o: Ovni): void {
    const r: RecompensaOvni = this.jogo.capturarOvni(o.pequeno);
    sons.tocar('captura');
    const { x, y } = o.c.position;
    this.particulasTela.emitir(x, y, { qtd: 40, cor: [0x5dffb0, 0xffe066, 0xffffff], velocidade: [80, 300], vida: [0.5, 1.1], tamanho: [2, 5], brilho: true });
    const texto =
      r.tipo === 'energia' ? `+${fmt(r.valor)} energia` : r.tipo === 'producao' ? `Produção ×${r.mult}!` : `Clique ×${r.mult}!`;
    this.numeros.mostrar(x, y, texto, { cor: 0x5dffb0, escala: o.pequeno ? 1 : 1.5, vida: 1.8 });
    this.removerOvni(o);
  }

  private removerOvni(o: Ovni): void {
    o.c.destroy({ children: true });
    this.ovnis = this.ovnis.filter((x) => x !== o);
    if (this.ovnis.length === 0) this.jogo.ovniTerminou();
  }

  private atualizarOvnis(dt: number): void {
    const W = this.app.screen.width;
    for (const o of [...this.ovnis]) {
      o.t += dt;
      if (o.t < 0) continue;
      o.c.visible = true;
      const k = o.t / o.dur;
      if (k >= 1) {
        this.removerOvni(o);
        continue;
      }
      const x0 = o.dir === 1 ? -80 : W + 80;
      const x1 = o.dir === 1 ? W + 80 : -80;
      o.c.x = x0 + (x1 - x0) * k;
      o.c.y = o.y0 + Math.sin(o.t * 2.2) * 25;
      o.c.rotation = Math.sin(o.t * 3) * 0.12;
      const pulso = (o.t * 1.4) % 1;
      o.c.anel.scale.set(0.8 + pulso * 0.7);
      o.c.anel.alpha = 1 - pulso;
      o.c.rotulo.rotation = -o.c.rotation;
      o.c.rotulo.y = -44 + Math.sin(o.t * 7) * 3;
      if (Math.random() < dt * 25) {
        this.particulasTela.emitir(o.c.x, o.c.y + 8, { qtd: 1, cor: [0xffe066, 0x5dffb0], velocidade: [10, 40], vida: [0.4, 0.8], tamanho: [1.5, 3], brilho: true });
      }
      o.c.luzes.forEach((l, i) => (l.alpha = Math.sin(o.t * 10 + i) > 0 ? 1 : 0.2));
    }
    this.atualizarEt(dt);
  }

  /** Raio Trator: o ET sobe no planeta e derruba os OVNIs a tiros (duas pistolas na onda). */
  private atualizarEt(dt: number): void {
    const temEt = nivel(this.jogo.estado, 'raioTrator') > 0 && !this.modoHorizonte;
    const { x0, x1 } = this.areaVisivel;
    const alvos: AlvoEt<Ovni>[] = [];
    if (temEt) {
      for (const o of this.ovnis) {
        if (o.t < 0 || o.c.x < x0 + 20 || o.c.x > x1 - 20) continue;
        alvos.push({ x: o.c.x, y: o.c.y, ref: o });
      }
    }
    const R = this.escala * 100;
    const tam = Math.min(1.7, Math.max(1.2, this.escala * 1.5));
    this.et.update(dt, temEt && this.ovnis.length > 0, this.ondaOvni, alvos, { x: this.centro.x, y: this.centro.y - R * 0.97 }, tam);
  }

  // ---------- Chuva de meteoros ----------

  private comecarChuva(qtd: number): void {
    // fora do planeta, no meio de uma animação ou com a aba escondida, a chuva não acontece
    if (this.modoHorizonte || this.animando || document.hidden) {
      this.jogo.chuvaTerminou(0, 0, true);
      return;
    }
    sons.tocar('alerta');
    this.tremer(4);
    this.chuva = { total: qtd, atingidos: 0, timerCanhao: 1.5 };
    this.canhoesOcupados.clear();
    const W = this.app.screen.width;
    const mobile = W < BREAK_MOBILE;
    const R = this.escala * 100;
    const duracaoChuva = 10;
    for (let i = 0; i < qtd; i++) {
      const c = desenharMeteoro();
      const tam = rand(0.85, 1.25) * (mobile ? 1 : 1.15);
      c.scale.set(tam);
      // área de toque generosa (~36 px de raio na tela), boa para o dedo
      c.hitArea = new Circle(0, 0, 36 / tam);
      c.eventMode = 'static';
      c.cursor = 'pointer';
      c.visible = false;
      // vêm de cima e dos lados (embaixo, no celular, fica a loja) e nascem logo na borda da área
      // visível, sem passar escondidos atrás do HUD
      const ang = rand(-165, -15) * (Math.PI / 180);
      const dist = this.distanciaAteBorda(ang) + 30;
      const m: Meteoro = {
        c,
        x: this.centro.x + Math.cos(ang) * dist,
        y: this.centro.y + Math.sin(ang) * dist,
        vel: Math.max(60, (dist - R) / rand(2.8, 3.6)),
        espera: 1.6 + (i / qtd) * duracaoChuva + rand(-0.3, 0.3),
        giro: rand(-4, 4),
        mirado: false,
      };
      c.on('pointerdown', () => {
        sons.destravar();
        this.destruirMeteoro(m);
      });
      this.camadaMeteoros.addChild(c);
      this.meteoros.push(m);
    }
  }

  /** Altura da gaveta da loja no celular (0 no computador). */
  alturaGaveta(): number {
    return this.gaveta;
  }

  /** Há uma constelação no céu agora (a interface some para liberar a tela). */
  constelacaoNaTela(): boolean {
    return this.constelacao.ativa;
  }

  /** Meteoros que ainda vão cair ou estão caindo (para o aviso na tela). */
  meteorosRestantes(): number {
    return this.meteoros.length;
  }

  /** Distância do centro do planeta até a borda da área visível, na direção `ang`. */
  private distanciaAteBorda(ang: number): number {
    const { x0, x1, y0 } = this.areaVisivel;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let t = Infinity;
    if (dx > 0.001) t = Math.min(t, (x1 - this.centro.x) / dx);
    if (dx < -0.001) t = Math.min(t, (x0 - this.centro.x) / dx);
    if (dy < -0.001) t = Math.min(t, (y0 - this.centro.y) / dy);
    return Math.max(this.escala * 100 + 80, t);
  }

  private destruirMeteoro(m: Meteoro): void {
    if (!this.meteoros.includes(m)) return;
    const valor = this.jogo.meteoroDestruido();
    sons.tocar('meteoro', { pitch: rand(0.85, 1.15) });
    this.particulasTela.emitir(m.x, m.y, {
      qtd: this.reduzido() ? 10 : 26, cor: [0x8a7a6a, 0xff8a1f, 0xffe066, 0xffffff], velocidade: [60, 260],
      vida: [0.3, 0.8], tamanho: [2, 5], brilho: true,
    });
    this.numeros.mostrar(m.x, m.y - 14, `+${fmt(valor)}`, { cor: 0xffe066, escala: 1.1 });
    this.removerMeteoro(m);
  }

  private meteoroBateu(m: Meteoro): void {
    const perda = this.jogo.meteoroAtingiu();
    this.chuva.atingidos++;
    sons.tocar('impacto');
    this.tremer(9);
    this.apertar(0.09);
    const local = this.mundo.toLocal(new Point(m.x, m.y));
    const ang = Math.atan2(local.y, local.x);
    this.particulas.emitir(local.x, local.y, {
      qtd: this.reduzido() ? 14 : 34, cor: [0xff5a4f, 0xff8a1f, 0xffe066, 0x6b5a4e], velocidade: [60, 240],
      vida: [0.4, 1], tamanho: [2, 5], angulo: ang, abertura: 1.5, brilho: true,
    });
    if (perda > 0) this.numeros.mostrar(m.x, m.y - 10, `-${fmt(perda)}`, { cor: 0xff5a4f, escala: 1.3, vida: 1.4 });
    this.removerMeteoro(m);
  }

  private removerMeteoro(m: Meteoro): void {
    m.c.destroy({ children: true });
    this.meteoros = this.meteoros.filter((x) => x !== m);
    if (this.meteoros.length === 0) this.jogo.chuvaTerminou(this.chuva.total, this.chuva.atingidos);
  }

  private limparMeteoros(): void {
    for (const m of this.meteoros) m.c.destroy({ children: true });
    if (this.meteoros.length) this.jogo.chuvaTerminou(this.chuva.total, this.chuva.atingidos, true);
    this.meteoros = [];
  }

  /** Canhões girando para mirar (não aceitam outro alvo até voltar). */
  private canhoesOcupados = new Set<Container>();

  /** Os canhões ajudam na defesa: giram até o meteoro, atiram e voltam a mirar o planeta. */
  private canhoesAtiram(dt: number): void {
    const canhoes = this.itens.pontasCanhoes();
    if (!canhoes.length) return;
    this.chuva.timerCanhao -= dt;
    if (this.chuva.timerCanhao > 0) return;
    const { x0, x1, y0 } = this.areaVisivel;
    const alvo = this.meteoros
      .filter((m) => m.espera <= 0 && !m.mirado && m.x > x0 && m.x < x1 && m.y > y0)
      .sort((a, b) => Math.hypot(a.x - this.centro.x, a.y - this.centro.y) - Math.hypot(b.x - this.centro.x, b.y - this.centro.y))[0];
    if (!alvo) return;
    // o canhão livre mais perto do meteoro
    const pos = this.mundo.toLocal(new Point(alvo.x, alvo.y));
    const livres = canhoes.filter((k) => !this.canhoesOcupados.has(k.c));
    if (!livres.length) return;
    const can = livres.sort((a, b) => Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y))[0];
    this.chuva.timerCanhao = 3 / canhoes.length;
    alvo.mirado = true;
    this.canhoesOcupados.add(can.c);
    const c = can.c;
    const angAlvo = () => {
      const p = this.mundo.toLocal(new Point(alvo.x, alvo.y));
      return Math.atan2(p.y - c.y, p.x - c.x);
    };
    gsap.killTweensOf(c, 'rotation');
    gsap.timeline({ onComplete: () => this.canhoesOcupados.delete(c) })
      .to(c, { rotation: girarPara(c.rotation, angAlvo()), duration: 0.2, ease: 'power2.out' })
      .call(() => {
        if (c.destroyed) return;
        if (!this.meteoros.includes(alvo)) return; // o jogador pegou antes
        // acerta a mira no meteoro (ele andou durante o giro) e atira da ponta do cano
        const ang = angAlvo();
        c.rotation = ang;
        const ponta = this.mundo.toGlobal(new Point(c.x + Math.cos(ang) * 32 * c.scale.x, c.y + Math.sin(ang) * 32 * c.scale.x));
        sons.tocar('laser', { volume: 0.6 });
        const laser = new Graphics();
        laser.blendMode = 'add';
        laser.moveTo(ponta.x, ponta.y).lineTo(alvo.x, alvo.y).stroke({ width: 8, color: 0xffe066, alpha: 0.45 });
        laser.moveTo(ponta.x, ponta.y).lineTo(alvo.x, alvo.y).stroke({ width: 2.5, color: 0xffffff });
        this.camadaMeteoros.addChild(laser);
        gsap.to(laser, { alpha: 0, duration: 0.3, onComplete: () => laser.destroy() });
        this.destruirMeteoro(alvo);
      })
      .to(c, { rotation: () => girarPara(c.rotation, Math.atan2(-c.y, -c.x)), duration: 0.5, ease: 'power2.inOut' }, '+=0.35');
  }

  private atualizarMeteoros(dt: number): void {
    if (!this.meteoros.length) return;
    const R = this.escala * 100;
    for (const m of [...this.meteoros]) {
      if (m.espera > 0) {
        m.espera -= dt;
        if (m.espera > 0) continue;
        m.c.visible = true;
        m.c.alpha = 0;
      }
      if (m.c.alpha < 1) m.c.alpha = Math.min(1, m.c.alpha + dt * 4);
      // segue o centro do planeta (que muda se a gaveta da loja abrir ou fechar)
      const dx = this.centro.x - m.x;
      const dy = this.centro.y - m.y;
      const d = Math.hypot(dx, dy);
      if (d <= R * 1.02) {
        this.meteoroBateu(m);
        continue;
      }
      const passo = Math.min(d, m.vel * dt);
      m.x += (dx / d) * passo;
      m.y += (dy / d) * passo;
      m.c.position.set(m.x, m.y);
      m.c.rotation = Math.atan2(dy, dx);
      m.c.rocha.rotation += m.giro * dt;
      m.c.fogo.scale.set(1.4 + Math.random() * 0.3);
      const pulso = (this.t * 2.5) % 1;
      m.c.mira.scale.set(0.9 + pulso * 0.5);
      m.c.mira.alpha = 1 - pulso;
      // rastro de fogo
      if (Math.random() < dt * (this.reduzido() ? 15 : 40)) {
        const tras = Math.atan2(-dy, -dx);
        this.particulasTela.emitir(m.x - (dx / d) * 10, m.y - (dy / d) * 10, {
          qtd: 1, cor: [0xff8a1f, 0xffe066, 0xff5a4f], velocidade: [10, 50], vida: [0.3, 0.6],
          tamanho: [2, 4.5], angulo: tras, abertura: 0.5, brilho: true,
        });
      }
    }
    this.canhoesAtiram(dt);
  }

  // ---------- Colapso ----------

  /** Animação de entrada no buraco negro. Resolve quando a tela está preta. */
  animarColapso(rapido: boolean): Promise<void> {
    this.animando = true;
    this.limparMeteoros();
    this.constelacao.limpar();
    this.limparAurora();
    sons.abafar(true);
    sons.tocar('colapso');
    const furoMundo = new Point(this.rachadura.x, this.rachadura.y);
    const furo = this.mundo.toGlobal(furoMundo);
    const b = this.buraco;
    b.mesh.position.set(furo.x, furo.y);
    b.mesh.scale.set(1);
    b.u.uTamanho = 0;
    b.u.uAlpha = 1;
    b.mesh.visible = true;
    this.velocidadeBuraco = 1;
    this.corVeu = 0x000000;
    this.layout();
    this.veu.alpha = 0;

    return new Promise((resolve) => {
      const tl = gsap.timeline({ onComplete: () => resolve() });
      if (rapido || this.reduzido()) tl.timeScale(2);
      const estado = { tremor: 0, puxao: 0 };
      tl.to(this.rachadura.scale, { x: 2.4, y: 2.4, duration: 0.8, ease: 'power2.in' }, 0)
        .to(estado, {
          tremor: 9, duration: 1.4, ease: 'power1.in',
          onUpdate: () => (this.tremorContinuo = this.reduzido() ? 0 : estado.tremor),
        }, 0)
        .call(() => (this.nivelRachadura = 0), [], 0.85)
        .to(b.u, { uTamanho: 1.1, duration: 1.0, ease: 'power2.out' }, 0.8)
        .to(estado, {
          puxao: 1, duration: 2, ease: 'power1.in',
          onUpdate: () => (this.fundo.puxar = { x: furo.x, y: furo.y, forca: estado.puxao }),
        }, 0.8);

      // itens puxados em espiral
      const objs = this.itens.todos();
      objs.forEach((o, i) => {
        const p0 = { x: o.x, y: o.y };
        const st = { k: 0 };
        tl.to(st, {
          k: 1, duration: 1.0, ease: 'power2.in',
          onUpdate: () => {
            const ang = st.k * 4;
            const dx = p0.x - furoMundo.x;
            const dy = p0.y - furoMundo.y;
            const f = 1 - st.k;
            o.x = furoMundo.x + (dx * Math.cos(ang) - dy * Math.sin(ang)) * f;
            o.y = furoMundo.y + (dx * Math.sin(ang) + dy * Math.cos(ang)) * f;
            o.scale.set(Math.max(0.01, f));
            o.rotation += 0.2;
          },
        }, 1.6 + i * 0.03);
      });

      // planeta esticado ("espaguetificação") e engolido
      const s = this.suporte;
      const angFuro = Math.atan2(furoMundo.y, furoMundo.x);
      tl.call(() => (s.rotation = angFuro), [], 2.2)
        .call(() => (this.planeta.container.rotation = -angFuro), [], 2.2)
        .to(s.scale, { x: 2.3, y: 0.35, duration: 0.55, ease: 'power2.in' }, 2.2)
        .to(s, { x: furoMundo.x * 0.6, y: furoMundo.y * 0.6, duration: 0.55, ease: 'power2.in' }, 2.2)
        .to(s.scale, { x: 0.01, y: 0.01, duration: 0.3, ease: 'power3.in' }, 2.75)
        .to(s, { x: furoMundo.x, y: furoMundo.y, duration: 0.3, ease: 'power3.in' }, 2.75)
        // mergulho
        .to(b.mesh.scale, { x: 14, y: 14, duration: 0.65, ease: 'power3.in' }, 3.0)
        .to(this.veu, { alpha: 1, duration: 0.6, ease: 'power2.in' }, 3.0)
        .call(() => {
          this.tremorContinuo = 0;
          this.fundo.puxar = null;
        }, [], 3.6);
    });
  }

  private posicionarBuracoHorizonte(): void {
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    const m = Math.min(W, H);
    this.buraco.mesh.position.set(W / 2, H / 2);
    // disco de ~0.55 da menor dimensão em volta da árvore
    this.buraco.mesh.scale.set((m * 0.6) / 300);
  }

  /** Mostra o interior do buraco negro (fundo da tela da árvore). */
  entrarHorizonte(comAnimacao = true): void {
    this.modoHorizonte = true;
    this.animando = false;
    this.mundo.visible = false;
    this.limparOvnis();
    this.limparMeteoros();
    this.constelacao.limpar();
    this.limparAurora();
    this.itens.limpar();
    this.resetarSuporte();
    this.fundo.brilho = 0.45;
    this.fundo.puxar = null;
    const b = this.buraco;
    b.mesh.visible = true;
    b.u.uTamanho = 1;
    b.u.uAlpha = 1;
    this.velocidadeBuraco = 0.35;
    this.posicionarBuracoHorizonte();
    this.corVeu = 0x000000;
    this.layout();
    if (comAnimacao) {
      this.veu.alpha = 1;
      gsap.to(this.veu, { alpha: 0, duration: 1.2, ease: 'power2.out' });
      // a Matéria Escura cai como partículas roxas
      const W = this.app.screen.width;
      const H = this.app.screen.height;
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          this.particulasTela.emitir(rand(0, W), -10, {
            qtd: 14, cor: [0x9b5de5, 0xc38bff, 0xffffff], velocidade: [40, 120], vida: [1.4, 2.2],
            tamanho: [2, 5], brilho: true, angulo: Math.PI / 2, abertura: 0.6, arrasto: 0.5,
            alvo: { x: W / 2, y: H / 2, forca: 1.6 },
          });
        }, 200 + i * 150);
      }
    } else {
      this.veu.alpha = 0;
    }
  }

  private resetarSuporte(matarAnimacoes = true): void {
    const s = this.suporte;
    if (matarAnimacoes) {
      gsap.killTweensOf(s);
      gsap.killTweensOf(s.scale);
    }
    s.position.set(0, 0);
    s.rotation = 0;
    s.scale.set(1);
    this.planeta.container.rotation = 0;
    this.rachadura.scale.set(1);
  }

  private limparOvnis(): void {
    this.et.limpar();
    for (const o of this.ovnis) o.c.destroy({ children: true });
    if (this.ovnis.length) this.jogo.ovniTerminou();
    this.ovnis = [];
  }

  // ---------- Final: o planeta explode ----------

  /** Durante a explosão final os itens param de trabalhar e são arremessados. */
  private itensVoando = false;

  /** 100% das conquistas: o planeta racha e explode. Resolve com a tela coberta de branco. */
  animarExplosao(): Promise<void> {
    this.animando = true;
    this.limparOvnis();
    this.limparMeteoros();
    this.constelacao.limpar();
    this.limparAurora();
    this.jogo.cancelarAurora();
    sons.tocar('colapso');
    const trincas = new Graphics();
    this.suporte.addChild(trincas);
    const segs: number[][] = [];
    for (let k = 0; k < 11; k++) {
      let a = rand(0, Math.PI * 2);
      let x = rand(-15, 15);
      let y = rand(-15, 15);
      for (let i = 0; i < 7; i++) {
        const nx = x + Math.cos(a) * rand(10, 20);
        const ny = y + Math.sin(a) * rand(10, 20);
        if (Math.hypot(nx, ny) > 97) break;
        segs.push([x, y, nx, ny]);
        x = nx;
        y = ny;
        a += rand(-0.7, 0.7);
      }
    }
    const st = { k: 0, tremor: 0 };
    const desenhar = () => {
      trincas.clear();
      const n = Math.ceil(segs.length * st.k);
      for (let i = 0; i < n; i++) trincas.moveTo(segs[i][0], segs[i][1]).lineTo(segs[i][2], segs[i][3]).stroke({ width: 7, color: 0xff8a1f, alpha: 0.4 });
      for (let i = 0; i < n; i++) trincas.moveTo(segs[i][0], segs[i][1]).lineTo(segs[i][2], segs[i][3]).stroke({ width: 2.2, color: 0xfff3c4 });
    };
    this.corVeu = 0xffffff;
    this.layout();
    this.veu.alpha = 0;
    const cor = hexParaNum(planetaDef(this.jogo.estado.planeta).corDestaque);

    return new Promise((resolve) => {
      const tl = gsap.timeline({ onComplete: () => resolve() });
      tl.to(st, {
        k: 1, tremor: 14, duration: 2.6, ease: 'power1.in',
        onUpdate: () => {
          desenhar();
          this.planeta.flash = st.k * 0.6;
          this.tremorContinuo = this.reduzido() ? 0 : st.tremor;
        },
      })
        .call(() => {
          sons.tocar('critico', { pitch: 0.5, volume: 1 });
          this.tremorContinuo = 0;
          this.tremer(22);
          trincas.destroy();
          // a onda de choque arremessa todos os itens para longe, girando
          this.itensVoando = true;
          for (const o of this.itens.todos()) {
            gsap.killTweensOf(o);
            gsap.killTweensOf(o.scale);
            const ang = Math.atan2(o.y, o.x) + rand(-0.3, 0.3);
            const dist = rand(700, 1300);
            const dur = rand(1.1, 1.8);
            gsap.to(o, { x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, rotation: o.rotation + rand(-14, 14), duration: dur, ease: 'power2.out' });
            gsap.to(o, { alpha: 0, duration: dur, ease: 'power2.in' });
          }
          for (const qtd of [140, 120]) {
            this.particulas.emitir(0, 0, { qtd, cor: [0xfff3c4, 0xff8a1f, 0xffc857, cor], velocidade: [120, 720], vida: [0.8, 2.2], tamanho: [2, 7], brilho: true });
          }
        }, [], 2.6)
        .to(this.suporte.scale, { x: 1.7, y: 1.7, duration: 0.35, ease: 'power2.out' }, 2.6)
        .to(this.suporte, { alpha: 0, duration: 0.35 }, 2.6)
        .to(this.veu, { alpha: 0.95, duration: 0.12 }, 2.6)
        .to(this.veu, { alpha: 0, duration: 0.7 }, 2.75)
        .to(this.veu, { alpha: 1, duration: 1.4, ease: 'power2.in' }, 4.0);
    });
  }

  /** Continuar jogando depois do final: um planeta novo se forma no lugar. */
  restaurarDepoisDoFinal(): void {
    this.planeta.flash = 0;
    // os itens voltam do zero, montados de novo em volta do planeta novo
    this.itens.limpar();
    this.itensVoando = false;
    this.itens.sincronizar(this.jogo.estado.itens);
    this.resetarSuporte();
    this.suporte.alpha = 1;
    this.suporte.scale.set(0.2);
    gsap.to(this.suporte.scale, { x: 1, y: 1, duration: 1.2, ease: 'back.out(1.6)' });
    gsap.to(this.veu, {
      alpha: 0, duration: 1.2, ease: 'power2.out',
      onComplete: () => {
        this.corVeu = 0x000000;
        this.layout();
        this.animando = false;
      },
    });
  }

  /** Saída do buraco negro: flash branco e um planeta novo se forma da poeira. */
  animarRenascer(): Promise<void> {
    this.animando = true;
    sons.tocar('renascer');
    const b = this.buraco;
    const rapido = this.reduzido();
    return new Promise((resolve) => {
      const tl = gsap.timeline({
        onComplete: () => {
          this.animando = false;
          resolve();
        },
      });
      if (rapido) tl.timeScale(2);
      this.corVeu = 0xffffff;
      this.layout();
      this.veu.alpha = 0;
      tl.to(b.u, { uTamanho: 0.05, duration: 0.5, ease: 'power3.in' }, 0)
        .to(this.veu, { alpha: 1, duration: 0.3, ease: 'power2.in' }, 0.35)
        .call(() => {
          b.mesh.visible = false;
          this.modoHorizonte = false;
          this.fundo.brilho = 1;
          this.mundo.visible = true;
          this.resetarSuporte(false);
          this.suporte.scale.set(0.01);
          this.definirPlaneta(this.jogo.estado.planeta);
          this.itens.sincronizar(this.jogo.estado.itens);
          this.planeta.flash = 1;
          const def = planetaDef(this.jogo.estado.planeta);
          const cores = [...def.visual.cores.map(hexParaNum), hexParaNum(def.visual.atmosfera)];
          for (let i = 0; i < 70; i++) {
            const a = rand(0, Math.PI * 2);
            const r = rand(180, 320);
            this.particulas.emitir(Math.cos(a) * r, Math.sin(a) * r, {
              qtd: 1, cor: cores, velocidade: [60, 140], vida: [1.0, 1.6], tamanho: [2, 6], brilho: true,
              angulo: a + Math.PI / 2, abertura: 0.2, arrasto: 0.6, alvo: { x: 0, y: 0, forca: 5 },
            });
          }
          sons.abafar(false);
        }, [], 0.7)
        .to(this.veu, { alpha: 0, duration: 0.9, ease: 'power2.out' }, 0.75)
        .to(this.suporte.scale, { x: 1, y: 1, duration: 1.3, ease: 'elastic.out(1, 0.45)' }, 1.1)
        .to(this.planeta, { flash: 0, duration: 1.2, ease: 'power2.out' }, 1.1);
    });
  }

  // ---------- Loop ----------

  private update(dt: number): void {
    this.t += dt;
    const t = this.t;
    this.fundo.nebulosasVivas.reduzido = this.reduzido();
    this.fundo.update(dt, t);
    this.planeta.update(t);
    if (!this.modoHorizonte && !this.itensVoando) this.itens.update(dt, t);
    this.particulas.update(dt);
    this.particulasTela.update(dt);
    this.numeros.update(dt);
    this.numerosClique.update(dt);
    this.atualizarOvnis(dt);
    this.atualizarMeteoros(dt);
    this.constelacao.update(dt);
    this.atualizarAurora(dt);
    this.atualizarSegurar(dt);
    this.buraco.u.uTime = (this.buraco.u.uTime as number) + dt * this.velocidadeBuraco;

    // rachadura cresce com a Matéria Escura disponível
    if (!this.animando && !this.modoHorizonte) {
      const ganho = this.jogo.podeColapsar() ? this.jogo.ganhoColapso() : 0;
      const alvo = ganho > 0 ? Math.min(1, 0.25 + Math.log10(ganho) / 4) : 0;
      this.nivelRachadura += (alvo - this.nivelRachadura) * Math.min(1, dt * 2);
      if (alvo === 0 && this.nivelRachadura < 0.01) this.nivelRachadura = 0;
    }
    this.desenharRachadura();

    // tremor de tela
    const tr = Math.max(this.tremor, this.tremorContinuo);
    if (tr > 0.1) {
      this.mundo.position.set(this.centro.x + rand(-tr, tr), this.centro.y + rand(-tr, tr));
      this.tremor *= Math.pow(0.002, dt);
    } else {
      this.tremor = 0;
      this.mundo.position.set(this.centro.x, this.centro.y);
    }

    if (!this.animando && !this.modoHorizonte && this.planetaAtual !== this.jogo.estado.planeta) {
      this.definirPlaneta(this.jogo.estado.planeta);
    }
  }

  /** Recarrega tudo do estado (depois de importar um save, por exemplo). */
  recarregar(): void {
    this.limparOvnis();
    this.limparMeteoros();
    this.constelacao.limpar();
    this.limparAurora();
    this.jogo.cancelarAurora();
    if (this.jogo.estado.noHorizonte) {
      this.entrarHorizonte(false);
    } else {
      this.modoHorizonte = false;
      this.buraco.mesh.visible = false;
      this.mundo.visible = true;
      this.fundo.brilho = 1;
      this.veu.alpha = 0;
      this.resetarSuporte();
      this.definirPlaneta(this.jogo.estado.planeta);
      this.itens.sincronizar(this.jogo.estado.itens);
    }
  }
}

export type { NomeSom };
