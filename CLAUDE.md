# Planet Clicker

- Toda atualização publicada precisa de uma entrada nova no topo de `src/data/novidades.ts`
  (versão, data, resumo curto e itens `novo` / `melhoria` / `correcao`) e da mesma versão em `package.json`.
  Quem já jogava vê essa janela uma vez ao abrir o jogo; a versão aparece em Opções.
- Celular é prioridade: teste cada mudança numa tela de celular.
- Fluxo: push na branch `teste` (publica em /teste/), o dono testa no celular e aprova, aí PR para a `main`.
