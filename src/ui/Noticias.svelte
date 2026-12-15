<script lang="ts">
  import { onMount } from 'svelte';
  import { jogo } from '../app';
  import Icone from './Icone.svelte';

  const GERAIS = [
    'Cientistas confirmam: clicar em planetas é 100% seguro. Provavelmente.',
    'Sindicato das Luvas Magnéticas pede pausa para o café.',
    'Drone Coletor nº 4.512 é promovido a Drone Coletor Sênior.',
    'Pesquisa: 9 em cada 10 satélites preferem órbitas geoestacionárias.',
    'Foguete volta de viagem com souvenir: uma pedra. Era só uma pedra.',
    'Astrônomos detectam sinal estranho. Era alguém clicando muito rápido.',
    'Estação Orbital inaugura cafeteria com vista para o vazio infinito.',
    'Martelo de Plasma acusado de "exagero" por comitê de ética planetária.',
    'Moradores reclamam: "o planeta não para de tremer".',
    'Especialistas recomendam: hidrate-se entre um clique e outro.',
  ];

  const POR_PLANETA: Record<number, string[]> = {
    1: ['Terra Nova ganha prêmio de "planeta mais clicável do setor".', 'Baleias de Terra Nova aprendem a imitar o som dos cliques.'],
    2: ['Perfuratriz encontra fóssil de batata em Rubra.', 'Tempestade de poeira em Rubra: drones pedem óculos.'],
    3: ['Pinguins espaciais de Glacius exigem ar-condicionado mais fraco.', 'Avistamentos de OVNIs triplicam em Glacius. Ninguém está surpreso.'],
    4: ['Vulcanis registra 40°C à sombra. A sombra está em chamas.', 'Turistas de Vulcanis voltam "levemente tostados".'],
    5: ['Os anéis de Aurora estão tortos. Alguém clicou forte demais.', 'Físicos notam uma rachadura no espaço perto de Aurora. "Deve ser nada."'],
    6: ['Peixes luminosos de Abissal fazem show de luzes gratuito.', 'Mergulhador em Abissal acha o fundo. Era outro planeta.'],
    7: ['Cristais de Cristalis refletem tanta luz que o dia dura 40 horas.', 'Joalheiros da galáxia entram em pânico com a oferta de Cristalis.'],
    8: ['Em Umbra, as duas luas disputam quem ilumina menos.', 'Moradores de Umbra pedem mais lâmpadas. E menos sustos.'],
    9: ['A Nebulosa Viva espirrou. Três sistemas solares ficaram roxos.', 'Poetas declaram a Nebulosa Viva "o planeta mais fotogênico".'],
    10: ['Bem-vindo ao Núcleo Galáctico. Por favor, não clique no centro da galáxia. Tarde demais.'],
  };

  let atual = $state('');
  let chave = $state(0);

  function sortear() {
    const e = jogo.estado;
    const locais = POR_PLANETA[e.planeta] ?? [];
    const extras: string[] = [];
    if (e.colapsos > 0) extras.push(`Relatório: a singularidade já foi rompida ${e.colapsos} ${e.colapsos === 1 ? 'vez' : 'vezes'}. Seguradoras desistem.`);
    if (e.stats.ovnis > 0) extras.push('Alienígenas negam envolvimento com os bônus misteriosos. "Foi o vento."');
    const pool = [...locais, ...locais, ...GERAIS, ...extras];
    let nova = atual;
    while (nova === atual && pool.length > 1) nova = pool[Math.floor(Math.random() * pool.length)];
    atual = nova;
    chave++;
  }

  onMount(() => {
    sortear();
    const id = setInterval(sortear, 14000);
    return () => clearInterval(id);
  });
</script>

<div class="noticias">
  <span class="tag"><Icone n="p-jornal" tamanho="18px" cor="var(--destaque)" /></span>
  {#key chave}
    <span class="texto">{atual}</span>
  {/key}
</div>

<style>
  .noticias {
    position: absolute;
    left: 74px;
    right: calc(var(--loja) + 12px);
    bottom: 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--texto-suave);
    pointer-events: none;
    z-index: 4;
    justify-content: center;
  }
  .texto {
    animation: aparecer 0.6s ease;
    font-style: italic;
    text-align: center;
  }
  .tag {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    flex-shrink: 0;
    border-radius: 8px;
    background: rgba(79, 209, 255, 0.1);
    border: 1px solid rgba(79, 209, 255, 0.35);
  }
  @media (max-width: 820px) {
    .noticias {
      display: none;
    }
  }
</style>
