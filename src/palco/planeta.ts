import { Circle, Container, Geometry, Mesh, Shader } from 'pixi.js';
import type { PlanetaDef } from '../core/tipos';
import { FRAG_PLANETA } from './shaders';
import { criarMeshShader, hexParaRgb } from './util';

/** O planeta: shader procedural, raio de 100 unidades. */
export class PlanetaVisual {
  readonly container = new Container();
  private mesh: Mesh<Geometry, Shader>;
  private u: Record<string, any>;
  /** 0 a 1: deixa o planeta branco (impacto, renascimento). */
  flash = 0;

  constructor() {
    const v3 = () => ({ value: new Float32Array(3), type: 'vec3<f32>' });
    const f = (value = 0) => ({ value, type: 'f32' });
    const { mesh, u } = criarMeshShader(220, FRAG_PLANETA, {
      uTime: f(),
      uRot: f(),
      uEscala: f(2),
      uAgua: f(0.5),
      uNuvens: f(),
      uBrilho: f(),
      uAneis: f(),
      uFaixas: f(),
      uSemente: f(),
      uAlpha: f(1),
      uFlash: f(),
      uC1: v3(),
      uC2: v3(),
      uC3: v3(),
      uC4: v3(),
      uAtm: v3(),
      uCorBrilho: v3(),
      uCorAnel: v3(),
    });
    this.mesh = mesh;
    this.u = u;
    this.container.addChild(mesh);
    this.container.eventMode = 'static';
    this.container.cursor = 'pointer';
    this.container.hitArea = new Circle(0, 0, 104);
  }

  definir(def: PlanetaDef): void {
    const v = def.visual;
    const u = this.u;
    u.uC1 = hexParaRgb(v.cores[0]);
    u.uC2 = hexParaRgb(v.cores[1]);
    u.uC3 = hexParaRgb(v.cores[2]);
    u.uC4 = hexParaRgb(v.cores[3]);
    u.uAtm = hexParaRgb(v.atmosfera);
    u.uCorBrilho = hexParaRgb(v.corBrilho);
    u.uCorAnel = hexParaRgb(v.corAnel);
    u.uAgua = v.agua;
    u.uEscala = v.escala;
    u.uNuvens = v.nuvens;
    u.uBrilho = v.brilho;
    u.uAneis = v.aneis;
    u.uFaixas = v.faixas;
    u.uRot = v.rotacao * 6;
    u.uSemente = v.semente;
  }

  update(t: number): void {
    this.u.uTime = t;
    this.u.uFlash = this.flash;
  }

  set opacidade(a: number) {
    this.u.uAlpha = a;
  }
}
