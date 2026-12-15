# Planet Clicker

## Atualizações e novidades
- Toda atualização publicada precisa de uma entrada nova no topo de `src/data/novidades.ts`
  (versão, data, resumo curto e itens `novo` / `melhoria` / `correcao`) e da mesma versão em `package.json`.
  Quem já jogava vê essa janela uma vez ao abrir o jogo; a versão aparece em Opções.
- Toda thread escreve o texto de novidades e sobe a versão **antes** de o dono aprovar a ida para a `main`
  (ou seja, isso já vai junto para a branch `teste`).

## Como organizar o trabalho
- Várias funcionalidades novas: cada uma deve ser uma thread diferente.
- Fluxo: push na branch `teste` (publica em /teste/), o dono testa no celular e aprova, aí PR da `teste` para a `main`.
- Assim que as alterações chegam na `main` (PR mergeado), a thread deve ser fechada/resolvida.

## Qualidade
- Celular é prioridade: teste cada mudança numa tela de celular.
