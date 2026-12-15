import LZString from 'lz-string';
import { criarEstadoInicial, VERSAO_SAVE, type Estado } from './estado';
import { CONQUISTAS } from '../data/conquistas';

// A versão de teste (/teste/) fica no mesmo domínio: usa outro save para não mexer no progresso real.
const CHAVE = import.meta.env.VITE_TESTE ? 'planet-clicker-v2-teste' : 'planet-clicker-v2';

/** Junta o save com o estado inicial, para saves antigos ganharem campos novos. */
function mesclar<T>(base: T, salvo: unknown): T {
  if (salvo === null || typeof salvo !== 'object' || Array.isArray(salvo)) {
    return (salvo === undefined ? base : (salvo as T));
  }
  if (base === null || typeof base !== 'object' || Array.isArray(base)) return salvo as T;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(salvo as Record<string, unknown>)) {
    out[k] = k in out ? mesclar(out[k], v) : v;
  }
  return out as T;
}

function migrar(estado: Estado): Estado {
  // Conquistas que deixaram de existir (ex.: colapso_25 virou colapso_20) não contam mais.
  const validas = new Set(CONQUISTAS.map((c) => c.id));
  estado.conquistas = estado.conquistas.filter((id) => validas.has(id));
  estado.versao = VERSAO_SAVE;
  return estado;
}

export function serializar(estado: Estado): string {
  return JSON.stringify({ ...estado, salvoEm: Date.now() });
}

export function desserializar(json: string): Estado {
  const dados = JSON.parse(json);
  if (typeof dados !== 'object' || dados === null || typeof dados.energia !== 'number') {
    throw new Error('Save inválido');
  }
  return migrar(mesclar(criarEstadoInicial(), dados));
}

export function salvar(estado: Estado): void {
  estado.salvoEm = Date.now();
  try {
    localStorage.setItem(CHAVE, LZString.compressToUTF16(serializar(estado)));
  } catch (err) {
    console.warn('Não foi possível salvar', err);
  }
}

export function carregar(): Estado | null {
  const bruto = localStorage.getItem(CHAVE);
  if (!bruto) return null;
  try {
    const json = LZString.decompressFromUTF16(bruto);
    return json ? desserializar(json) : null;
  } catch (err) {
    console.warn('Save corrompido, começando do zero', err);
    return null;
  }
}

export function apagarSave(): void {
  localStorage.removeItem(CHAVE);
}

export function exportarSave(estado: Estado): string {
  return LZString.compressToBase64(serializar(estado));
}

export function importarSave(texto: string): Estado {
  const json = LZString.decompressFromBase64(texto.trim());
  if (!json) throw new Error('Código de save inválido');
  return desserializar(json);
}
