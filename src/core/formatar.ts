const SUFIXOS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

function sufixoLetras(indice: number): string {
  // depois de Dc: aa, ab, ac ... az, ba ...
  const n = indice - SUFIXOS.length;
  const a = 'abcdefghijklmnopqrstuvwxyz';
  return a[Math.floor(n / 26) % 26] + a[n % 26];
}

export type Notacao = 'curta' | 'cientifica';

let notacaoAtual: Notacao = 'curta';

export function definirNotacao(n: Notacao): void {
  notacaoAtual = n;
}

/** Formata números grandes: 1.23 K, 45.6 M, 7.89 Qa... */
export function fmt(n: number, casas = 2): string {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n, casas);
  if (n < 1000) {
    if (n < 10 && n % 1 !== 0) return n.toFixed(1).replace(/\.0$/, '');
    return Math.floor(n).toString();
  }
  const exp = Math.floor(Math.log10(n));
  if (notacaoAtual === 'cientifica') {
    return `${(n / Math.pow(10, exp)).toFixed(casas)}e${exp}`;
  }
  const grupo = Math.floor(exp / 3);
  const valor = n / Math.pow(1000, grupo);
  const sufixo = grupo < SUFIXOS.length ? SUFIXOS[grupo] : sufixoLetras(grupo);
  const decimais = valor >= 100 ? Math.max(0, casas - 2) : valor >= 10 ? Math.max(0, casas - 1) : casas;
  return `${valor.toFixed(decimais)} ${sufixo}`;
}

/** Inteiro com separador de milhar (para estatísticas). */
export function fmtInteiro(n: number): string {
  if (n >= 1e9) return fmt(n);
  return Math.floor(n).toLocaleString('pt-BR');
}

export function fmtTempo(segundos: number): string {
  const s = Math.floor(segundos);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}min`;
  if (m > 0) return `${m}min ${ss}s`;
  return `${ss}s`;
}
