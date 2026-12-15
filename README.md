# Planet Clicker

Jogo incremental (idle/clicker) espacial para a web. Clique no planeta, compre itens que aparecem
e trabalham em volta dele, avance por 10 planetas e rompa a singularidade para entrar no buraco negro,
onde fica a árvore de melhorias permanentes.

**Stack:** Vite + TypeScript + Svelte 5 (interface) + PixiJS 8 (planeta em shader, partículas e efeitos) + GSAP.
Os sons são sintetizados na hora com a Web Audio API, sem arquivos de áudio.

## Rodando

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes da economia
npm run sim      # simula um jogador e mostra o tempo até cada planeta
npm run build    # gera a versão final em dist/
```

`npm run sim -- 2 3 4` simula 2 cliques/s, até 3h por run, com 4 Colapsos.

### Modo debug

Para testar sem farmar, ligue o menu de debug (ícone de inseto no menu da esquerda) de um destes jeitos:

- em **Opções**, toque 5 vezes em "Planet Clicker v2.0" no rodapé;
- ou abra o jogo com `?debug` no fim da URL.

O menu dá energia (de 1 K a 1 Sx), itens, upgrades, Matéria Escura, viagem ao próximo planeta,
velocidade do tempo (até ×1000) e chama OVNIs. Ele também funciona no site publicado.

No `npm run dev` também dá para usar o console do navegador:

```js
debug.energia(1e9)   // dá energia
debug.velocidade(10) // acelera o tempo
debug.itens(10)      // +10 de cada item
debug.materia(100)   // dá Matéria Escura
debug.ovni()         // chama um OVNI
```

## Arte

As ilustrações dos itens e upgrades ficam em `public/arte/<id>.webp`, recortadas da folha
`docs/arte/referencia.png` com `node scripts/recortar-referencia.mjs`. O que não tem ilustração
(conquistas, árvore do Horizonte, botões) usa ícones de [game-icons.net](https://game-icons.net) (CC BY 3.0).
Para trocar uma ilustração, basta colocar outro `<id>.webp` na pasta e rodar `npm run icones`.

## Estrutura

```
src/
  core/      regras do jogo, sem tela: estado, economia (fórmulas), jogo, save
  data/      itens, upgrades, planetas, árvore do Horizonte, conquistas
  palco/     PixiJS: planeta (shader), itens na cena, OVNI, buraco negro
  ui/        Svelte: HUD, loja, Horizonte, janelas
  audio/     efeitos sonoros e música ambiente
tests/       testes e simulador de balanceamento
docs/        documento de design
```

O design completo está em [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

## Publicação

Um push na `main` roda os testes, gera o build e publica no GitHub Pages
(ative em *Settings → Pages → Source: GitHub Actions*).

### Versão de teste

A branch `teste` é publicada junto, na subpasta `/teste/` do mesmo site
(`https://<usuario>.github.io/planet-clicker/teste/`). Um push nela dispara o deploy pela `main`,
que gera as duas versões. A versão de teste mostra um selo "TESTE", tem `[TESTE]` no título
e usa outro save (`planet-clicker-v2-teste`), então não mexe no progresso da versão normal.

Fluxo: as mudanças vão para a `teste`, são testadas no celular pelo link de teste e,
aprovadas, entram na `main` por pull request.

Para gerar a versão de teste localmente: `VITE_TESTE=1 npm run build`.
