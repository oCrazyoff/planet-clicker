/**
 * Desenhos vetoriais dos itens (unidades: o planeta tem raio 100).
 */
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { texturaBrilho } from './util';

const CONTORNO = { width: 1.6, color: 0x141a33, alignment: 0.5 } as const;

function brilho(cor: number, escala: number, alpha = 0.5): Sprite {
  const s = new Sprite(texturaBrilho(64));
  s.anchor.set(0.5);
  s.tint = cor;
  s.scale.set(escala);
  s.alpha = alpha;
  s.blendMode = 'add';
  return s;
}

/** Luva apontando para +x: mão de armadura com o indicador esticado (o gesto de clicar). */
export function desenharLuva(): Container {
  const c = new Container();
  const g = new Graphics();
  // punho de armadura
  g.roundRect(-22, -9.5, 10, 19, 3).fill(0x7c3aed).stroke(CONTORNO);
  g.rect(-19, -9.5, 2.2, 19).fill(0xc4b5fd);
  // dorso da mão
  g.roundRect(-14, -10, 18, 20, 7).fill(0xf4f6ff).stroke(CONTORNO);
  g.roundRect(-11, -6.5, 10, 13, 4).fill(0xb14bff).stroke({ width: 1, color: 0x141a33 });
  g.circle(-6, 0, 2.6).fill(0x4fd1ff);
  g.circle(-6, 0, 1.1).fill(0xffffff);
  // indicador esticado
  g.roundRect(1, -10, 17, 5.6, 2.8).fill(0xf4f6ff).stroke(CONTORNO);
  g.roundRect(13, -10, 5, 5.6, 2.8).fill(0xc4b5fd);
  // dedos dobrados
  g.roundRect(1, -4, 8, 4.8, 2.4).fill(0xe2e6f3).stroke(CONTORNO);
  g.roundRect(1, 0.8, 8, 4.8, 2.4).fill(0xe2e6f3).stroke(CONTORNO);
  g.roundRect(0, 5.4, 7, 4.4, 2.2).fill(0xe2e6f3).stroke(CONTORNO);
  // polegar
  g.roundRect(-5, -15, 9, 5.4, 2.7).fill(0xf4f6ff).stroke(CONTORNO);
  c.addChild(g);
  return c;
}

/** Quadricóptero visto de lado: corpo branco, dois rotores girando e câmera embaixo. */
export function desenharDrone(): Container & { rotores: Graphics[] } {
  const c = new Container() as Container & { rotores: Graphics[] };
  c.addChild(brilho(0x4fd1ff, 0.45, 0.35));
  const g = new Graphics();
  // braços e mastros dos rotores
  g.moveTo(-14, -2).lineTo(14, -2).stroke({ width: 2.4, color: 0x5b6478 });
  g.roundRect(-15.5, -7, 3, 6, 1).fill(0x2a3045);
  g.roundRect(12.5, -7, 3, 6, 1).fill(0x2a3045);
  // trem de pouso
  g.moveTo(-5, 3).lineTo(-9, 9).lineTo(-12, 9).moveTo(5, 3).lineTo(9, 9).lineTo(12, 9).stroke({ width: 1.4, color: 0x5b6478 });
  // corpo
  g.roundRect(-9, -6, 18, 10, 5).fill(0xf4f6ff).stroke(CONTORNO);
  g.roundRect(-5, -4, 10, 3.4, 1.7).fill(0x4fd1ff);
  g.rect(-9, 0.5, 18, 1.4).fill(0xc9d3e6);
  // câmera
  g.circle(0, 5.5, 2.8).fill(0x2a3045).stroke({ width: 1, color: 0x141a33 });
  g.circle(0, 5.5, 1.1).fill(0x5dffb0);
  c.addChild(g);
  c.rotores = [-14, 14].map((x) => {
    const r = new Graphics();
    r.ellipse(0, 0, 9, 1.9).fill({ color: 0xdff6ff, alpha: 0.55 }).stroke({ width: 0.8, color: 0x4fd1ff, alpha: 0.9 });
    r.circle(0, 0, 1.3).fill(0x2a3045);
    r.position.set(x, -7.5);
    c.addChild(r);
    return r;
  });
  return c;
}

/** Martelo com a cabeça na origem, cabo para -y. */
export function desenharMartelo(): Container & { aura: Sprite; ang: number } {
  const c = new Container() as Container & { aura: Sprite; ang: number };
  c.ang = 0;
  c.aura = brilho(0xff3df2, 0.9, 0.45);
  c.addChild(c.aura);
  const g = new Graphics();
  // cabo de madeira com fitas de pegada
  g.roundRect(-2.4, -48, 4.8, 42, 2).fill(0x8a5a35).stroke(CONTORNO);
  for (const y of [-44, -39, -34]) g.rect(-2.4, y, 4.8, 2).fill(0x3b2416);
  g.circle(0, -49.5, 3.6).fill(0x5b6478).stroke(CONTORNO);
  // cabeça: bloco de plasma com faces de aço
  g.roundRect(-14, -9, 28, 17, 3).fill(0x8b5cf6).stroke(CONTORNO);
  g.rect(-10, -9, 2.6, 17).fill(0xd4d9e6);
  g.rect(7.4, -9, 2.6, 17).fill(0xd4d9e6);
  g.roundRect(-19, -10.5, 6, 20, 2).fill(0xc3cad8).stroke(CONTORNO);
  g.roundRect(13, -10.5, 6, 20, 2).fill(0xc3cad8).stroke(CONTORNO);
  g.circle(-0.5, -0.5, 4.2).fill(0xff7af5);
  g.circle(-0.5, -0.5, 1.8).fill(0xffffff);
  c.addChild(g);
  return c;
}

export function desenharSatelite(): Container & { luz: Graphics } {
  const c = new Container() as Container & { luz: Graphics };
  const g = new Graphics();
  for (const x of [-23, 7]) {
    g.rect(x, -4, 16, 8).fill(0x2f62d1).stroke(CONTORNO);
    g.moveTo(x + 5.3, -4).lineTo(x + 5.3, 4).moveTo(x + 10.6, -4).lineTo(x + 10.6, 4).stroke({ width: 0.8, color: 0x9cc0ff });
  }
  g.moveTo(-7, 0).lineTo(7, 0).stroke({ width: 1.5, color: 0x8892a8 });
  g.roundRect(-6, -6, 12, 12, 2).fill(0xe2e6ef).stroke(CONTORNO);
  g.moveTo(0, -6).lineTo(0, -12).stroke({ width: 1.2, color: 0x8892a8 });
  c.addChild(g);
  c.luz = new Graphics().circle(0, -13, 2).fill(0xff3b3b);
  c.addChild(c.luz);
  return c;
}

/** Perfuratriz: a ponta aponta para +y (para dentro do planeta). */
export function desenharPerfuratriz(): Container & { broca: Graphics; base: { x: number; y: number } } {
  const c = new Container() as Container & { broca: Graphics; base: { x: number; y: number } };
  c.base = { x: 0, y: 0 };
  const corpo = new Graphics();
  corpo.roundRect(-9, -26, 18, 15, 3).fill(0xffc21a).stroke(CONTORNO);
  corpo.rect(-9, -20, 18, 3).fill(0x141a33);
  corpo.roundRect(-5, -32, 10, 7, 2).fill(0x5b6478).stroke(CONTORNO);
  corpo.circle(0, -29, 1.5).fill(0x5dffb0);
  c.broca = new Graphics();
  c.broca.poly([-6, -11, 6, -11, 0, 8]).fill(0xc3cad8).stroke(CONTORNO);
  c.broca.moveTo(-4, -7).lineTo(4, -4).moveTo(-3, -2).lineTo(3, 1).moveTo(-1.5, 3).lineTo(1.5, 5).stroke({ width: 1, color: 0x5b6478 });
  c.addChild(c.broca, corpo);
  return c;
}

/** Foguete apontando para -y. */
export function desenharFoguete(): Container & { chama: Container } {
  const c = new Container() as Container & { chama: Container };
  c.chama = new Container();
  const ch = new Graphics();
  ch.poly([-4, 8, 4, 8, 0, 26]).fill(0xff8a1f);
  ch.poly([-2.2, 8, 2.2, 8, 0, 18]).fill(0xffe066);
  c.chama.addChild(brilho(0xff8a1f, 0.5, 0.6), ch);
  c.chama.y = 0;
  c.addChild(c.chama);
  const g = new Graphics();
  g.poly([-4, 2, -10, 10, -4, 8]).fill(0xff4d5e).stroke(CONTORNO);
  g.poly([4, 2, 10, 10, 4, 8]).fill(0xff4d5e).stroke(CONTORNO);
  g.roundRect(-5, -14, 10, 24, 5).fill(0xf4f6ff).stroke(CONTORNO);
  g.poly([-5, -11, 5, -11, 0, -22]).fill(0xff4d5e).stroke(CONTORNO);
  g.circle(0, -4, 2.6).fill(0x4fd1ff).stroke({ width: 1, color: 0x141a33 });
  c.addChild(g);
  return c;
}

/** Canhão com o cano apontando para +x. */
export function desenharCanhao(): Container & { carga: Sprite } {
  const c = new Container() as Container & { carga: Sprite };
  const g = new Graphics();
  g.rect(-30, -3, 14, 6).fill(0x2f62d1).stroke(CONTORNO);
  g.rect(-30, -14, 6, 28).fill(0x2f62d1).stroke(CONTORNO);
  g.roundRect(0, -5, 30, 10, 2).fill(0x8892a8).stroke(CONTORNO);
  g.rect(26, -6.5, 6, 13).fill(0x5b6478).stroke(CONTORNO);
  g.circle(0, 0, 15).fill(0xc3cad8).stroke(CONTORNO);
  g.circle(0, 0, 7).fill(0x2a3045);
  g.circle(0, 0, 3.5).fill(0xffe066);
  c.addChild(g);
  c.carga = brilho(0xffe066, 0.8, 0);
  c.carga.x = 32;
  c.addChild(c.carga);
  return c;
}

export function desenharEstacao(): Container & { anel: Container } {
  const c = new Container() as Container & { anel: Container };
  c.anel = new Container();
  const a = new Graphics();
  a.circle(0, 0, 30).stroke({ width: 7, color: 0x8892a8 });
  a.circle(0, 0, 30).stroke({ width: 3, color: 0xc3cad8 });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    a.moveTo(Math.cos(ang) * 8, Math.sin(ang) * 8).lineTo(Math.cos(ang) * 27, Math.sin(ang) * 27).stroke({ width: 2.5, color: 0x8892a8 });
  }
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    a.circle(Math.cos(ang) * 30, Math.sin(ang) * 30, 1.3).fill(i % 3 === 0 ? 0xffe066 : 0x9cc0ff);
  }
  c.anel.addChild(a);
  const centro = new Graphics();
  centro.rect(-44, -5, 22, 10).fill(0x2f62d1).stroke(CONTORNO);
  centro.rect(22, -5, 22, 10).fill(0x2f62d1).stroke(CONTORNO);
  centro.circle(0, 0, 9).fill(0xe2e6ef).stroke(CONTORNO);
  centro.circle(0, 0, 3).fill(0x4fd1ff);
  c.addChild(c.anel, centro);
  return c;
}

export function desenharNave(): Container {
  const c = new Container();
  c.addChild(brilho(0x4fd1ff, 0.25, 0.6));
  const g = new Graphics();
  g.poly([5, 0, -4, -3.5, -2, 0, -4, 3.5]).fill(0xf4f6ff).stroke({ width: 1, color: 0x141a33 });
  c.addChild(g);
  return c;
}

/** Anel da Lança Gravitacional (raio 140). */
export function desenharAnelLanca(): Graphics {
  const g = new Graphics();
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / n * 0.55;
    g.arc(0, 0, 140, a0, a1).stroke({ width: 2.5, color: 0x9d7bff, alpha: 0.75 });
  }
  return g;
}

export function desenharNoLanca(): Container {
  const c = new Container();
  c.addChild(brilho(0xb388ff, 0.45, 0.8));
  const g = new Graphics();
  g.poly([0, -7, 5, 0, 0, 7, -5, 0]).fill(0xd4bfff).stroke(CONTORNO);
  c.addChild(g);
  return c;
}

export function desenharOvni(): Container & { luzes: Graphics[]; anel: Graphics; rotulo: Container } {
  const c = new Container() as Container & { luzes: Graphics[]; anel: Graphics; rotulo: Container };
  // anel pulsante e aviso "CLIQUE!": deixa claro que dá para pegar
  c.anel = new Graphics().circle(0, 0, 36).stroke({ width: 3, color: 0xffe066 });
  c.addChild(c.anel);
  c.addChild(brilho(0xffe066, 1.6, 0.35));
  c.addChild(brilho(0x5dffb0, 1.3, 0.55));
  const g = new Graphics();
  g.ellipse(0, -6, 12, 10).fill({ color: 0x9ff7ff, alpha: 0.75 }).stroke(CONTORNO);
  g.circle(0, -7, 4).fill(0x5dffb0);
  g.circle(-1.4, -8, 0.9).fill(0x141a33);
  g.circle(1.4, -8, 0.9).fill(0x141a33);
  g.ellipse(0, 2, 30, 9).fill(0xa8b3c9).stroke(CONTORNO);
  g.ellipse(0, 0, 22, 4).fill(0xd8deea);
  c.addChild(g);
  c.luzes = [-20, -10, 0, 10, 20].map((x) => {
    const l = new Graphics().circle(0, 0, 2).fill(0xffe066);
    l.position.set(x, 4);
    c.addChild(l);
    return l;
  });
  c.rotulo = new Container();
  const txt = new Text({
    text: 'CLIQUE!',
    style: { fontFamily: 'Orbitron, sans-serif', fontSize: 13, fontWeight: '900', fill: 0xffe066, stroke: { color: 0x141a33, width: 4 }, letterSpacing: 1 },
  });
  txt.anchor.set(0.5);
  const seta = new Graphics().poly([-6, 0, 6, 0, 0, 7]).fill(0xffe066).stroke({ width: 2, color: 0x141a33 });
  seta.y = 10;
  c.rotulo.addChild(txt, seta);
  c.rotulo.y = -42;
  c.addChild(c.rotulo);
  return c;
}

/** Meteoro: rocha irregular com crateras, envolta em fogo (aponta para +x, o lado da frente). */
export function desenharMeteoro(): Container & { fogo: Sprite; rocha: Graphics; mira: Graphics } {
  const c = new Container() as Container & { fogo: Sprite; rocha: Graphics; mira: Graphics };
  // anel vermelho piscando: deixa claro que dá para tocar
  c.mira = new Graphics().circle(0, 0, 26).stroke({ width: 2.5, color: 0xff5a4f });
  c.addChild(c.mira);
  c.fogo = brilho(0xff8a1f, 1.5, 0.75);
  c.addChild(c.fogo);
  c.addChild(brilho(0xffe066, 0.8, 0.5));
  const g = new Graphics();
  const pts: number[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 11 + Math.random() * 4;
    pts.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.poly(pts).fill(0x6b5a4e).stroke(CONTORNO);
  g.circle(-3, -3, 3.2).fill(0x4a3d35);
  g.circle(4, 3, 2.3).fill(0x4a3d35);
  g.circle(-4, 5, 1.6).fill(0x4a3d35);
  // lado da frente aquecido
  g.arc(0, 0, 11, -1.1, 1.1).stroke({ width: 3, color: 0xff8a1f, alpha: 0.9 });
  c.rocha = g;
  c.addChild(g);
  return c;
}

/** Braço do ET com a pistolinha de raio (aponta para +x a partir do ombro). */
export type BracoEt = Container & { pistola: Container; clarao: Sprite };

function desenharBracoEt(): BracoEt {
  const c = new Container() as BracoEt;
  const g = new Graphics();
  g.roundRect(-1.5, -2.2, 12, 4.4, 2.2).fill(0x6fdc5a).stroke(CONTORNO);
  c.addChild(g);
  c.pistola = new Container();
  const p = new Graphics();
  // pistolinha de raio: cabo, corpo, anéis e ponta brilhando
  p.roundRect(9, -0.5, 4, 6, 1.5).fill(0x5b6478).stroke(CONTORNO);
  p.roundRect(8, -4.5, 13, 6, 2.5).fill(0xc3cad8).stroke(CONTORNO);
  p.rect(12, -4.5, 1.6, 6).fill(0x8f5bff);
  p.rect(15, -4.5, 1.6, 6).fill(0x8f5bff);
  p.roundRect(20, -3.2, 4, 3.4, 1).fill(0x5b6478).stroke(CONTORNO);
  p.circle(24.5, -1.5, 1.6).fill(0x5dffb0);
  c.pistola.addChild(p);
  c.addChild(c.pistola);
  // mão por cima do cabo
  c.addChild(new Graphics().circle(10.5, 0, 2.8).fill(0x6fdc5a).stroke(CONTORNO));
  c.clarao = brilho(0x5dffb0, 0.55, 0);
  c.clarao.position.set(25, -1.5);
  c.addChild(c.clarao);
  return c;
}

/**
 * ET atirador (Raio Trator): de frente, pés na origem.
 * `bracoDir` sempre segura uma pistola; `bracoEsq` só ganha a segunda na onda de OVNIs.
 */
export function desenharEt(): Container & { corpo: Container; bracoDir: BracoEt; bracoEsq: BracoEt; antenas: Graphics[] } {
  const c = new Container() as Container & { corpo: Container; bracoDir: BracoEt; bracoEsq: BracoEt; antenas: Graphics[] };
  c.corpo = new Container();
  c.addChild(c.corpo);
  const verde = 0x6fdc5a;
  const g = new Graphics();
  // pernas
  g.roundRect(-5.5, -9, 4, 9, 2).fill(0x4fb83f).stroke(CONTORNO);
  g.roundRect(1.5, -9, 4, 9, 2).fill(0x4fb83f).stroke(CONTORNO);
  g.ellipse(-4, 0, 3.6, 1.8).fill(0x2f62d1).stroke(CONTORNO);
  g.ellipse(4, 0, 3.6, 1.8).fill(0x2f62d1).stroke(CONTORNO);
  // corpo com macacão espacial
  g.ellipse(0, -14, 7.5, 8).fill(0x8f5bff).stroke(CONTORNO);
  g.ellipse(0, -13, 3.6, 4.6).fill(0xb48cff);
  g.circle(0, -15, 1.4).fill(0xffe066);
  // pescoço e cabeça grande
  g.rect(-2, -23, 4, 3).fill(verde);
  g.ellipse(0, -32, 12.5, 10.5).fill(verde).stroke(CONTORNO);
  g.ellipse(-4, -37, 5, 2.2).fill({ color: 0xffffff, alpha: 0.25 });
  // olhos amendoados
  g.ellipse(-4.4, -31, 3.3, 4.6).fill(0x141a33);
  g.ellipse(4.4, -31, 3.3, 4.6).fill(0x141a33);
  g.circle(-3.6, -33, 1.1).fill(0xffffff);
  g.circle(5.2, -33, 1.1).fill(0xffffff);
  // boquinha
  g.moveTo(-1.6, -25.4).quadraticCurveTo(0, -24.2, 1.6, -25.4).stroke({ width: 1, color: 0x141a33 });
  c.corpo.addChild(g);
  // antenas com bolinhas brilhando
  c.antenas = [-4.5, 4.5].map((x, i) => {
    const a = new Graphics();
    a.moveTo(0, 0).lineTo(i ? 3 : -3, -9).stroke({ width: 1.4, color: 0x141a33 });
    a.circle(i ? 3 : -3, -10, 2.2).fill(0xffe066).stroke({ width: 1, color: 0x141a33 });
    a.position.set(x, -41);
    c.corpo.addChild(a);
    return a;
  });
  // um braço de cada lado do corpo
  c.bracoEsq = desenharBracoEt();
  c.bracoEsq.position.set(-6.5, -17);
  c.bracoDir = desenharBracoEt();
  c.bracoDir.position.set(6.5, -17);
  c.corpo.addChild(c.bracoEsq, c.bracoDir);
  return c;
}
