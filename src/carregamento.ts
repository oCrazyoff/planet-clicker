/** Controla a tela de carregamento que já vem pronta no index.html. */
const tela = () => document.getElementById('carregamento');

export function progresso(pct: number, texto?: string): void {
  const t = tela();
  if (!t) return;
  const barra = t.querySelector<HTMLElement>('.barra i');
  if (barra) barra.style.width = `${Math.max(8, Math.min(100, pct))}%`;
  const p = t.querySelector('p');
  if (texto && p) p.textContent = texto;
}

/** Espera, no máximo, `ms` milissegundos por uma promessa (nunca trava o carregamento). */
export function noMaximo<T>(p: Promise<T>, ms: number): Promise<T | void> {
  return Promise.race([p, new Promise<void>((r) => setTimeout(r, ms))]);
}

/** Baixa as ilustrações dos itens antes de mostrar a loja, para não aparecerem pela metade. */
export function precarregarImagens(urls: string[], aoCarregar: (feitas: number) => void): Promise<void> {
  let feitas = 0;
  return Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((ok) => {
          const img = new Image();
          img.onload = img.onerror = () => {
            aoCarregar(++feitas);
            ok();
          };
          img.src = url;
        }),
    ),
  ).then(() => undefined);
}

export function concluir(): void {
  const t = tela();
  if (!t) return;
  progresso(100, 'Pronto!');
  t.classList.add('saindo');
  setTimeout(() => t.remove(), 600);
}
