// Recorta os ícones da folha de referência (docs/arte/referencia.png, 864×1152) em public/arte/<id>.webp.
// As posições foram medidas na imagem: 4.1 itens/upgrades de item à esquerda, 4.2 a 4.5 à direita.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const ORIGEM = process.argv[2] ?? 'docs/arte/referencia.png';
const ITENS = ['luva', 'drone', 'martelo', 'satelite', 'perfuratriz', 'foguete', 'canhao', 'estacao', 'lanca', 'dyson'];
const LINHAS = [145, 245, 344, 443, 542, 641, 741, 840, 939, 1039];
const COLS = [128, 215, 302, 389];

/** id → [x, y, largura, altura] */
const caixas = {};
ITENS.forEach((id, i) => {
  caixas[id] = [38, LINHAS[i] - 3, 72, 62];
  COLS.forEach((x, t) => (caixas[`${id}_t${t + 1}`] = [x, LINHAS[i], 72, 64]));
});
const grade = (ids, xs, ys, w, h) =>
  ids.forEach((id, k) => id && (caixas[id] = [xs[k % xs.length], ys[Math.floor(k / xs.length)], w, h]));
grade(['toque_firme', 'eco_gravitacional', 'ressonancia', 'toque_critico', 'critico_supernova', 'ritmo_frenetico', 'combo_infinito', 'dedo_neutron'],
  [508, 591, 673, 756], [146, 256], 72, 72);
grade(['logistica', 'rede_comunicacao', 'reatores_fusao', 'computacao_quantica', 'motor_dobra', 'consciencia_coletiva'], [512, 622, 733], [424, 545], 93, 83);
grade(['rele_orbital', 'plataforma_lancamento', 'porto_espacial', 'fundacao_estelar', 'mao_de_gaia'], [512, 622, 733], [723, 845], 93, 83);
grade(['radar', 'tecnologia_alienigena', 'frota_alienigena'], [512, 622, 733], [1013], 93, 83);

/**
 * Tira o fundo liso do painel em volta de um item: preenche a partir das bordas
 * enquanto a cor continua parecida com o fundo, e suaviza a borda do recorte.
 */
async function semFundo(entrada) {
  const { data, info } = await entrada.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const cor = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const borda = [];
  for (let x = 0; x < W; x++) borda.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) borda.push(y * W, y * W + W - 1);
  const ref = borda.map(cor).sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))[Math.floor(borda.length / 2)];
  const fundo = new Uint8Array(W * H);
  const fila = borda.filter((i) => dist(cor(i), ref) < 60);
  fila.forEach((i) => (fundo[i] = 1));
  while (fila.length) {
    const i = fila.pop();
    const x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (fundo[j]) continue;
      const c = cor(j);
      if (dist(c, ref) < 60 && dist(c, cor(i)) < 24) {
        fundo[j] = 1;
        fila.push(j);
      }
    }
  }
  // alfa suavizado: média 3×3 da máscara
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let soma = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          soma += fundo[yy * W + xx];
          n++;
        }
      data[(y * W + x) * 4 + 3] = Math.round(255 * (1 - soma / n));
    }
  return sharp(data, { raw: { width: W, height: H, channels: 4 } });
}

mkdirSync('public/arte', { recursive: true });
for (const [id, [left, top, width, height]] of Object.entries(caixas)) {
  let img = sharp(ORIGEM).extract({ left, top, width, height });
  if (ITENS.includes(id)) img = await semFundo(img);
  await img
    .resize({ width: 160, height: 160, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: 'lanczos3' })
    .webp({ quality: 90 })
    .toFile(`public/arte/${id}.webp`);
}
console.log(`${Object.keys(caixas).length} ícones recortados em public/arte/`);
