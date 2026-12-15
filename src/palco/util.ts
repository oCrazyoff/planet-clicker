import { Geometry, GlProgram, Mesh, Shader, Texture, UniformGroup } from 'pixi.js';
import { VERTEX } from './shaders';

export function hexParaRgb(hex: string): Float32Array {
  const n = parseInt(hex.replace('#', ''), 16);
  return new Float32Array([((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
}

export function hexParaNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

/** Quadrado de -meio a +meio com UV de 0 a 1, para shaders de tela cheia. */
export function quad(meio: number): Geometry {
  return new Geometry({
    attributes: {
      aPosition: [-meio, -meio, meio, -meio, meio, meio, -meio, meio],
      aUV: [0, 0, 1, 0, 1, 1, 0, 1],
    },
    indexBuffer: [0, 1, 2, 0, 2, 3],
  });
}

export function criarMeshShader(
  meio: number,
  fragment: string,
  uniforms: Record<string, { value: unknown; type: string }>,
): { mesh: Mesh<Geometry, Shader>; u: Record<string, any> } {
  const grupo = new UniformGroup(uniforms as never);
  const shader = new Shader({
    glProgram: GlProgram.from({ vertex: VERTEX, fragment }),
    resources: { grupo },
  });
  const mesh = new Mesh({ geometry: quad(meio), shader });
  return { mesh, u: grupo.uniforms as Record<string, any> };
}

const cacheTexturas = new Map<string, Texture>();

/** Círculo suave (brilho) desenhado num canvas. */
export function texturaBrilho(tamanho = 64): Texture {
  const chave = `brilho${tamanho}`;
  const ja = cacheTexturas.get(chave);
  if (ja) return ja;
  const c = document.createElement('canvas');
  c.width = c.height = tamanho;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(tamanho / 2, tamanho / 2, 0, tamanho / 2, tamanho / 2, tamanho / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, tamanho, tamanho);
  const t = Texture.from(c);
  cacheTexturas.set(chave, t);
  return t;
}

/** Ponto sólido com borda suave. */
export function texturaPonto(): Texture {
  const ja = cacheTexturas.get('ponto');
  if (ja) return ja;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 16);
  const t = Texture.from(c);
  cacheTexturas.set('ponto', t);
  return t;
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Quantos exemplares mostrar na cena: 1, 2, 3... crescendo devagar. */
export function visiveis(qtd: number, max: number): number {
  if (qtd <= 0) return 0;
  return Math.min(max, Math.floor(Math.log2(qtd)) + 1);
}
