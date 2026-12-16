/** Vertex padrão para Mesh no PixiJS 8. */
export const VERTEX = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}
`;

const RUIDO = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return v;
}
`;

/**
 * Planeta procedural. O quadrado vai de -2.2 a 2.2 (em raios do planeta),
 * para caber a atmosfera e os anéis.
 */
export const FRAG_PLANETA = /* glsl */ `
in vec2 vUV;
out vec4 finalColor;

uniform float uTime;
uniform float uRot;
uniform float uEscala;
uniform float uAgua;
uniform float uNuvens;
uniform float uBrilho;
uniform float uAneis;
uniform float uFaixas;
uniform float uSemente;
uniform float uAlpha;
uniform float uFlash;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec3 uC4;
uniform vec3 uAtm;
uniform vec3 uCorBrilho;
uniform vec3 uCorAnel;

${RUIDO}

vec3 rotY(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}

vec4 anel(vec2 p, out float frente) {
  float ang = -0.32;
  vec2 pr = vec2(cos(ang) * p.x - sin(ang) * p.y, sin(ang) * p.x + cos(ang) * p.y);
  vec2 q = vec2(pr.x, pr.y / 0.26);
  float rr = length(q);
  frente = step(0.0, pr.y);
  float faixa = 0.55 + 0.45 * sin(rr * 38.0 + uSemente) * sin(rr * 11.0);
  float m = smoothstep(1.32, 1.4, rr) * smoothstep(2.08, 1.95, rr);
  m *= 0.25 + 0.75 * faixa;
  m *= mix(1.0, 0.35, smoothstep(1.62, 1.66, rr) * smoothstep(1.72, 1.68, rr));
  float a = m * 0.8 * uAneis;
  return vec4(uCorAnel * a, a);
}

void main() {
  vec2 p = (vUV * 2.0 - 1.0) * 2.2;
  float r = length(p);
  vec3 L = normalize(vec3(-0.55, -0.45, 0.7));

  vec4 res = vec4(0.0);

  float frente = 0.0;
  vec4 an = vec4(0.0);
  if (uAneis > 0.0) {
    an = anel(p, frente);
    res = an * (1.0 - frente);
  }

  // brilho da atmosfera por fora
  float glow = exp(-max(r - 1.0, 0.0) * 6.5) * 0.55 * smoothstep(0.96, 1.0, r);
  res = vec4(uAtm * glow, glow) + res * (1.0 - glow);

  if (r < 1.0) {
    vec3 n = vec3(p.x, p.y, sqrt(1.0 - r * r));
    vec3 sp = rotY(n, uTime * uRot);
    float h = fbm(sp * uEscala + uSemente);
    h = clamp((h - 0.22) / 0.56, 0.0, 1.0);
    if (uFaixas > 0.0) {
      float b = fbm(vec3(sp.y * 7.0 + h * 1.2, uSemente, sp.x * 0.6 + uTime * 0.02));
      h = mix(h, clamp((b - 0.2) / 0.6, 0.0, 1.0), uFaixas);
    }
    vec3 sup;
    if (h < uAgua) {
      sup = mix(uC1, uC2, smoothstep(0.0, uAgua, h));
    } else {
      float t = (h - uAgua) / max(1.0 - uAgua, 0.001);
      sup = mix(uC3, uC4, smoothstep(0.15, 0.95, t));
      sup = mix(uC2, sup, smoothstep(0.0, 0.06, t));
    }

    float nv = fbm(rotY(n, uTime * uRot * 1.35) * uEscala * 1.25 + 40.0 + uSemente);
    nv = smoothstep(0.48, 0.72, nv) * uNuvens;
    sup = mix(sup, vec3(1.0), nv * 0.85);

    float dif = clamp(dot(n, L), 0.0, 1.0);
    vec3 cor = sup * (0.1 + 1.0 * dif);

    // rachaduras brilhantes (lava, cristais, bioluminescência)
    if (uBrilho > 0.0) {
      float rid = 1.0 - abs(fbm(sp * uEscala * 1.6 + 7.0) * 2.0 - 1.0);
      rid = pow(rid, 10.0) * uBrilho;
      cor += uCorBrilho * rid * (0.7 + 0.3 * sin(uTime * 2.0 + h * 18.0)) * (1.0 - nv);
    }

    float borda = pow(1.0 - n.z, 2.5);
    cor += uAtm * borda * (0.15 + 0.7 * dif);
    cor = mix(cor, vec3(1.0), uFlash);

    float a = smoothstep(1.0, 0.988, r);
    res = vec4(cor * a, a) + res * (1.0 - a);
  }

  if (uAneis > 0.0) {
    res = an * frente + res * (1.0 - an.a * frente);
  }

  finalColor = res * uAlpha;
}
`;

/** Buraco negro com disco de acreção. Quadrado de -2.2 a 2.2. */
export const FRAG_BURACO = /* glsl */ `
in vec2 vUV;
out vec4 finalColor;

uniform float uTime;
uniform float uTamanho;
uniform float uAlpha;

${RUIDO}

vec4 disco(vec2 p, float lado) {
  vec2 q = vec2(p.x, p.y / 0.3);
  float rd = length(q);
  float ang = atan(q.y, q.x);
  float giro = ang + uTime * 1.6 / max(rd, 0.3);
  float n = fbm(vec3(cos(giro) * rd * 2.2, sin(giro) * rd * 2.2, rd * 3.0 - uTime * 0.2));
  float m = smoothstep(0.55, 0.75, rd) * smoothstep(2.05, 1.0, rd);
  float lado_ok = lado > 0.0 ? step(0.0, q.y) : 1.0 - step(0.0, q.y);
  float calor = smoothstep(2.0, 0.6, rd);
  vec3 cor = mix(vec3(1.0, 0.38, 0.08), vec3(1.0, 0.92, 0.75), calor);
  float doppler = 1.0 + 0.7 * cos(ang + 3.14159);
  float a = m * (0.35 + 0.9 * n) * lado_ok;
  return vec4(cor * a * doppler, a);
}

void main() {
  vec2 p = (vUV * 2.0 - 1.0) * 2.2 / max(uTamanho, 0.0001);
  float r = length(p);
  vec4 res = vec4(0.0);

  float glow = exp(-max(r - 0.5, 0.0) * 3.0) * 0.5;
  res = vec4(vec3(1.0, 0.5, 0.2) * glow * 0.6, glow * 0.6);

  // metade de trás do disco
  vec4 tras = disco(p, -1.0);
  res = tras + res * (1.0 - tras.a);

  // arco de luz por cima (o disco de trás, curvado pela gravidade)
  float arco = exp(-pow((length(vec2(p.x, (p.y + 0.05) * 1.25)) - 0.62) * 14.0, 2.0));
  arco *= smoothstep(0.1, -0.4, p.y);
  res = vec4(vec3(1.0, 0.75, 0.45) * arco, arco * 0.9) + res * (1.0 - arco * 0.9);

  // horizonte de eventos
  float h = smoothstep(0.5, 0.48, r);
  res = vec4(0.0, 0.0, 0.0, h) + res * (1.0 - h);

  // anel de fótons
  float foton = exp(-pow((r - 0.51) * 40.0, 2.0)) * 0.9;
  res = vec4(vec3(1.0, 0.85, 0.6) * foton, foton) + res * (1.0 - foton);

  vec4 frente = disco(p, 1.0);
  res = frente + res * (1.0 - frente.a);

  finalColor = res * uAlpha;
}
`;

/**
 * Aurora boreal: cortinas de luz que ondulam no céu, com raios verticais.
 * uCorA = cor da base da cortina, uCorB = cor do topo. uAspecto = largura / altura da faixa.
 */
export const FRAG_AURORA = /* glsl */ `
in vec2 vUV;
out vec4 finalColor;

uniform float uTime;
uniform float uAlpha;
uniform float uAspecto;
uniform vec3 uCorA;
uniform vec3 uCorB;

${RUIDO}

float cortina(vec2 uv, float off, float queda) {
  float x = uv.x * uAspecto;
  float linha = 0.62 + 0.12 * sin(x * 1.1 + uTime * 0.32 + off)
              + 0.07 * sin(x * 2.9 - uTime * 0.21 + off * 2.0)
              + 0.10 * (noise(vec3(x * 1.4, off, uTime * 0.12)) - 0.5);
  float h = linha - uv.y; // > 0 acima da linha
  float base = smoothstep(-0.035, 0.0, h);
  float corpo = exp(-max(h, 0.0) * queda);
  float raios = 0.35 + 0.65 * noise(vec3(x * 16.0, uTime * 0.5 + off, off));
  raios *= 0.6 + 0.4 * noise(vec3(x * 3.0, uTime * 0.25, off + 5.0));
  return base * corpo * raios;
}

void main() {
  vec2 uv = vUV;
  float a = cortina(uv, 0.0, 3.2);
  float b = cortina(uv, 2.3, 5.0) * 0.7;
  float c = cortina(uv, 4.7, 2.2) * 0.45;
  float i = a + b + c;
  // some nas bordas e no alto
  i *= smoothstep(0.0, 0.12, uv.x) * smoothstep(1.0, 0.88, uv.x);
  i *= smoothstep(0.0, 0.25, uv.y) * smoothstep(1.0, 0.85, uv.y);
  float alto = clamp((0.75 - uv.y) * 1.6, 0.0, 1.0);
  vec3 cor = mix(uCorA, uCorB, alto);
  float k = clamp(i, 0.0, 1.2) * uAlpha;
  finalColor = vec4(cor * k, k * 0.6);
}
`;
