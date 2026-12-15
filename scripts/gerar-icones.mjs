/**
 * Gera src/ui/icones-dados.ts só com os ícones do game-icons.net usados no código.
 * Procura por `icone: 'nome'` (dados) e `<Icone n="nome"` / `n={'nome'}` (componentes).
 * Roda sozinho antes do dev e do build (npm run icones).
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const conjunto = require('@iconify-json/game-icons/icons.json');
// Ícones desenhados à mão para o jogo (mapa, fechar, viajar): têm prefixo p-.
const proprios = JSON.parse(readFileSync('src/ui/icones-proprios.json', 'utf8'));
for (const [nome, body] of Object.entries(proprios)) conjunto.icons[nome] = { body };

const usados = new Set(['power-lightning']);
const padroes = [/icone:\s*'([a-z0-9-]+)'/g, /<Icone[^>]*?\bn="([a-z0-9-]+)"/g, /\bic\('([a-z0-9-]+)'\)/g];

function varrer(pasta) {
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) varrer(caminho);
    else if (/\.(ts|svelte)$/.test(nome) && !nome.startsWith('icones-dados')) {
      const texto = readFileSync(caminho, 'utf8');
      for (const p of padroes) for (const m of texto.matchAll(p)) usados.add(m[1]);
      // n={cond ? 'a' : 'b'}: pega os literais da expressão que são ícones de verdade.
      for (const m of texto.matchAll(/<Icone[^>]*?\bn=\{([^}]*)\}/g))
        for (const l of m[1].matchAll(/'([a-z0-9-]+)'/g)) if (conjunto.icons[l[1]]) usados.add(l[1]);
    }
  }
}
varrer('src');

const faltando = [...usados].filter((n) => !conjunto.icons[n]);
if (faltando.length) {
  console.error('Ícones que não existem no game-icons:', faltando.join(', '));
  process.exit(1);
}

const dados = Object.fromEntries([...usados].sort().map((n) => [n, conjunto.icons[n].body]));
const artes = existsSync('public/arte') ? readdirSync('public/arte').filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort() : [];
const saida = `// Gerado por scripts/gerar-icones.mjs, não edite à mão.
// Ícones de game-icons.net (CC BY 3.0): Lorc, Delapouite e outros autores.
export const ICONES: Record<string, string> = ${JSON.stringify(dados, null, 0)};

/** Ilustrações em public/arte/<id>.webp (scripts/recortar-referencia.mjs). */
export const ARTES = new Set<string>(${JSON.stringify(artes)});
`;
writeFileSync('src/ui/icones-dados.ts', saida);
console.log(`${usados.size} ícones gerados, ${artes.length} ilustrações`);
