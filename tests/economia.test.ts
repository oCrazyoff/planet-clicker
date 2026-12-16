import { describe, expect, it } from 'vitest';
import { Jogo, perdaMeteoro, perdaSobrecarga, qtdMeteoros } from '../src/core/jogo';
import { CHANCE_AURORA_BOA, EFEITOS_AURORA, sortearEfeitoAurora, TEMPO_ESCOLHA_AURORA } from '../src/data/aurora';
import { calcular, custoItem, ganhoColapso, maxCompravel, multPlaneta } from '../src/core/economia';
import { criarEstadoInicial } from '../src/core/estado';
import { ITEM_POR_ID, ITENS } from '../src/data/itens';
import { UPGRADES } from '../src/data/upgrades';
import { desserializar, serializar } from '../src/core/save';
import { fmt } from '../src/core/formatar';
import { PLANETAS } from '../src/data/planetas';

describe('dados', () => {
  it('tem 10 itens intercalando clique e passivo', () => {
    expect(ITENS).toHaveLength(10);
    ITENS.forEach((item, i) => expect(item.tipo).toBe(i % 2 === 0 ? 'clique' : 'passivo'));
  });
  it('tem 62 upgrades com ids únicos', () => {
    expect(UPGRADES).toHaveLength(62);
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(62);
  });
});

describe('custos', () => {
  it('soma de custos em lote bate com compras individuais', () => {
    const drone = ITEM_POR_ID.drone;
    let soma = 0;
    for (let i = 0; i < 10; i++) soma += custoItem(drone, i, 1, 1);
    const lote = custoItem(drone, 0, 10, 1);
    expect(lote).toBeLessThanOrEqual(soma);
    expect(lote).toBeGreaterThan(soma - 10);
  });
  it('maxCompravel não passa do dinheiro', () => {
    const luva = ITEM_POR_ID.luva;
    const n = maxCompravel(luva, 3, 5000, 1);
    expect(custoItem(luva, 3, n, 1)).toBeLessThanOrEqual(5000);
    expect(custoItem(luva, 3, n + 1, 1)).toBeGreaterThan(5000);
  });
});

describe('produção', () => {
  it('clique base é 1 e cresce com luvas (×2 na Terra Nova)', () => {
    const e = criarEstadoInicial();
    expect(calcular(e).clique).toBe(1);
    e.itens.luva = 3;
    expect(calcular(e).clique).toBe(7);
  });
  it('upgrade de item multiplica só aquele item', () => {
    const e = criarEstadoInicial();
    e.itens.drone = 10;
    const antes = calcular(e).eps;
    e.upgrades.push('drone_t3');
    expect(calcular(e).eps).toBeCloseTo(antes * 2);
  });
  it('planeta dá +25% acumulativo', () => {
    expect(multPlaneta(1, 0)).toBe(1);
    expect(multPlaneta(3, 0)).toBeCloseTo(1.5625);
  });
});

describe('jogo', () => {
  it('clicar dá energia e comprar gasta', () => {
    const j = new Jogo();
    for (let i = 0; i < 15; i++) j.clicar();
    expect(j.estado.energia).toBe(15);
    expect(j.comprarItem('luva')).toBe(true);
    expect(j.estado.energia).toBe(0);
    expect(j.estado.itens.luva).toBe(1);
  });
  it('descobre o planeta com a energia da run e depois precisa comprar a viagem', () => {
    const j = new Jogo();
    let descoberto = 0;
    j.eventos.on('planetaDescoberto', (p) => (descoberto = p.indice));
    expect(j.viajar()).toBe(false);
    j.estado.itens.drone = 1000;
    j.marcarSujo();
    j.tick(30);
    expect(descoberto).toBe(2);
    expect(j.estado.planeta).toBe(1);
    const custo = j.proximoPlaneta().custo;
    j.estado.energia = custo;
    expect(j.viajar()).toBe(true);
    expect(j.estado.planeta).toBe(2);
    expect(j.estado.energia).toBe(0);
  });
  it('cada planeta aplica seu bônus', () => {
    const e = criarEstadoInicial();
    e.itens.drone = 10;
    const antes = calcular(e).eps;
    e.planeta = 2;
    // Rubra: Drones ×2 e +25% de produção do planeta
    expect(calcular(e).eps).toBeCloseTo(antes * 2 * 1.25);
  });
  it('colapso dá Matéria Escura, reseta a run e renascer volta ao planeta 1', () => {
    const j = new Jogo();
    j.estado.planetaMaxVida = 5;
    j.estado.energiaRun = 4e9;
    j.estado.energia = 4e9;
    j.estado.itens.foguete = 20;
    expect(j.colapsar()).toBe(ganhoColapso(4e9));
    expect(j.estado.materiaEscura).toBe(ganhoColapso(4e9));
    expect(j.estado.itens.foguete).toBe(0);
    expect(j.estado.noHorizonte).toBe(true);
    expect(j.comprarNo('kit')).toBe(true);
    j.renascer();
    expect(j.estado.itens.luva).toBe(10);
    expect(j.estado.planeta).toBe(1);
  });
});

describe('save', () => {
  it('ida e volta preserva o estado', () => {
    const e = criarEstadoInicial();
    e.energia = 123;
    e.itens.satelite = 7;
    const volta = desserializar(serializar(e));
    expect(volta.energia).toBe(123);
    expect(volta.itens.satelite).toBe(7);
  });
});

describe('formatar', () => {
  it('usa sufixos curtos', () => {
    expect(fmt(999)).toBe('999');
    expect(fmt(1500)).toBe('1.50 K');
    expect(fmt(2.5e9)).toBe('2.50 B');
    expect(fmt(1e15)).toBe('1.00 Qa');
  });
});

describe('facilitadores', () => {
  it('cada agente só compra o seu item, dentro da meta e do orçamento', () => {
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    e.prestigio.agentes = 2; // luva e drone
    e.energia = 1e6;
    e.agentes.drone.meta = 5;
    e.agentes.luva.gasto = 1;
    j.tick(1.01);
    expect(e.itens.luva).toBe(10); // até 10 por segundo
    expect(e.itens.drone).toBe(5); // parou na meta
    expect(e.itens.martelo).toBe(0); // sem agente contratado
    e.agentes.luva.ativo = false;
    j.tick(1.01);
    expect(e.itens.luva).toBe(10);
  });
  it('com um planeta descoberto, agentes e gerente guardam o preço da viagem', () => {
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    e.prestigio.agentes = 2;
    e.prestigio.gerente = 3;
    e.itens.luva = 50;
    e.itens.drone = 50;
    e.agentes.luva.gasto = 1;
    e.agentes.drone.gasto = 1;
    e.gerente.gasto = 1;
    e.energiaRun = PLANETAS[1].energiaNecessaria; // descobre só o planeta 2
    const custo = j.proximoPlaneta().custo;
    expect(j.reservaPlaneta()).toBe(custo);
    e.energia = custo + 5; // sobra quase nada além da viagem
    j.tick(1.01);
    expect(e.itens.luva).toBe(50);
    expect(e.itens.drone).toBe(50);
    expect(e.upgrades).toHaveLength(0);
    expect(e.energia).toBeGreaterThanOrEqual(custo);
    expect(j.viajar()).toBe(true);
    expect(j.reservaPlaneta()).toBe(0); // planeta 3 ainda longe: voltam a gastar normal
  });
  it('gerente compra 1 upgrade e espera o intervalo do nível', () => {
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    e.prestigio.gerente = 1;
    e.itens.luva = 50;
    e.itens.drone = 50;
    e.energia = 1e9;
    j.tick(1.01);
    expect(e.upgrades).toHaveLength(1);
    expect(e.gerente.espera).toBe(3600);
    j.tick(1.01);
    expect(e.upgrades).toHaveLength(1);
    e.prestigio.gerente = 3; // subir para "assim que der" zera a espera que sobrou
    j.tick(1.01);
    expect(e.upgrades.length).toBeGreaterThan(3); // no máximo compra vários de uma vez
    const antes = e.upgrades.length;
    e.energia = 0;
    j.tick(1.01);
    expect(e.upgrades).toHaveLength(antes); // sem energia, não compra
  });
});

describe('ponto de partida', () => {
  it('cada base comprada adianta o planeta inicial, até Aurora', () => {
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    e.prestigio.atalho = 1;
    e.prestigio.baseGlacius = 1;
    e.prestigio.baseVulcanis = 1;
    e.prestigio.baseAurora = 1;
    e.noHorizonte = true;
    j.renascer();
    expect(e.planeta).toBe(5);
  });
});

describe('zerar o jogo', () => {
  it('100% das conquistas zera uma vez, guarda o tempo e o recorde', async () => {
    const { CONQUISTAS } = await import('../src/data/conquistas');
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    let vezes = 0;
    j.eventos.on('zerou', () => vezes++);
    e.stats.tempoJogado = 3723;
    e.conquistas = CONQUISTAS.slice(1).map((c) => c.id);
    j.checarConquistas();
    expect(vezes).toBe(0);
    e.conquistas.push(CONQUISTAS[0].id);
    j.checarConquistas();
    j.checarConquistas();
    expect(vezes).toBe(1);
    expect(e.zeradoEm).toBe(3723);
    expect(e.recordes).toEqual({ zerados: 1, melhorTempo: 3723 });
  });
  it('árvore completa só conta com todos os nós no máximo', async () => {
    const { NOS_PRESTIGIO } = await import('../src/data/prestigio');
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    for (const n of NOS_PRESTIGIO) e.prestigio[n.id] = n.niveisMax;
    e.prestigio.heranca = 19;
    j.checarConquistas();
    expect(e.conquistas).not.toContain('arvore_completa');
    e.prestigio.heranca = 20;
    j.checarConquistas();
    expect(e.conquistas).toContain('arvore_completa');
  });
});

describe('compra em lote', () => {
  it('só funciona com o nó e compra do mais barato até acabar a energia', () => {
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    e.itens.luva = 50;
    e.itens.drone = 50;
    e.energia = 1e12;
    expect(j.comprarTodosUpgrades()).toBe(0);
    e.prestigio.compraLote = 1;
    const n = j.comprarTodosUpgrades();
    expect(n).toBeGreaterThan(3);
    expect(e.upgrades).toHaveLength(n);
  });
});

describe('chuva de meteoros', () => {
  it('cada meteoro leva 3% da energia, no máximo 30 s de produção', () => {
    expect(perdaMeteoro(1000, 100, 1)).toBeCloseTo(30);
    expect(perdaMeteoro(1e9, 100, 1)).toBe(3000);
    expect(perdaMeteoro(0, 100, 1)).toBe(0);
  });
  it('cai mais meteoros nos planetas mais longe', () => {
    expect(qtdMeteoros(2)).toBeLessThan(qtdMeteoros(9));
  });
  it('só começa a partir do planeta 2', () => {
    const j = new Jogo(criarEstadoInicial());
    let chuvas = 0;
    j.eventos.on('chuva', () => chuvas++);
    j.estado.proximaChuva = 1;
    j.tick(2);
    expect(chuvas).toBe(0);
    j.estado.planeta = 2;
    j.tick(2);
    expect(chuvas).toBe(1);
    expect(j.chuvaAtiva).toBe(true);
  });
  it('meteoro que bate tira energia; defesa perfeita dá bônus', () => {
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    e.planeta = 2;
    e.itens.drone = 10;
    j.marcarSujo();
    e.energia = 1e6;
    expect(j.iniciarChuva()).toBe(true);
    const perda = j.meteoroAtingiu();
    expect(perda).toBeGreaterThan(0);
    expect(e.energia).toBeCloseTo(1e6 - perda);
    j.chuvaTerminou(10, 1);
    expect(j.chuvaAtiva).toBe(false);

    let bonus = 0;
    j.eventos.on('chuvaFim', (r) => (bonus = r.bonus));
    j.iniciarChuva();
    const antes = e.energia;
    j.meteoroDestruido();
    expect(e.stats.meteoros).toBe(1);
    j.chuvaTerminou(10, 0);
    expect(bonus).toBeGreaterThan(0);
    expect(e.energia).toBeGreaterThan(antes);
  });
});

describe('aurora boreal', () => {
  function jogoNoPlaneta2() {
    const j = new Jogo(criarEstadoInicial());
    const e = j.estado;
    e.planeta = 2;
    e.itens.drone = 10;
    e.itens.satelite = 5;
    e.itens.foguete = 2;
    j.marcarSujo();
    e.energia = 1e6;
    return j;
  }

  it('o sorteio é 70% bom e respeita a falta de satélites/foguetes', () => {
    expect(sortearEfeitoAurora(CHANCE_AURORA_BOA - 0.01, 0.5).bom).toBe(true);
    expect(sortearEfeitoAurora(CHANCE_AURORA_BOA + 0.01, 0.5).bom).toBe(false);
    for (let k = 0; k < 1; k += 0.05) expect(sortearEfeitoAurora(0.9, k, true).id).not.toBe('tempestade');
    const bons = EFEITOS_AURORA.filter((e) => e.bom).map((e) => e.id);
    const sorteados = new Set(Array.from({ length: 40 }, (_, i) => sortearEfeitoAurora(0, i / 40).id));
    expect([...sorteados].sort()).toEqual([...bons].sort());
  });

  it('aparece a partir do planeta 2 e some sozinha se o jogador não escolher', () => {
    const j = new Jogo(criarEstadoInicial());
    let auroras = 0;
    let fim = 0;
    j.eventos.on('aurora', () => auroras++);
    j.eventos.on('auroraFim', ({ ignorada }) => ignorada && fim++);
    j.estado.proximaAurora = 1;
    j.estado.proximaChuva = 999;
    j.tick(2);
    expect(auroras).toBe(0);
    j.estado.planeta = 2;
    j.tick(2);
    expect(auroras).toBe(1);
    expect(j.aurora).toBe('escolha');
    j.tick(TEMPO_ESCOLHA_AURORA + 1);
    expect(j.aurora).toBe(null);
    expect(fim).toBe(1);
  });

  it('efeitos bons: produção ×2, clique ×5, desconto de 20%, fragmentos', () => {
    const j = jogoNoPlaneta2();
    const eps = j.epsAtual();
    const clique = j.cliqueAtual();
    const custo = j.custoCompra('drone', 1);
    j.iniciarAurora();
    j.absorverAurora('energia');
    expect(j.epsAtual()).toBeCloseTo(eps * 2);
    expect(j.estado.stats.auroras).toBe(1);

    const j2 = jogoNoPlaneta2();
    j2.iniciarAurora();
    j2.absorverAurora('clique');
    expect(j2.cliqueAtual()).toBeCloseTo(clique * 5);

    const j3 = jogoNoPlaneta2();
    j3.iniciarAurora();
    j3.absorverAurora('desconto');
    expect(j3.custoCompra('drone', 1)).toBeLessThanOrEqual(Math.ceil(custo * 0.8));
    const u = UPGRADES[0];
    expect(j3.custoUpgrade(u)).toBe(Math.ceil(u.custo * 0.8));

    const j4 = jogoNoPlaneta2();
    j4.iniciarAurora();
    j4.absorverAurora('fragmentos');
    const antes = j4.estado.energia;
    const v = j4.coletarFragmento();
    expect(v).toBeGreaterThan(0);
    expect(j4.estado.energia).toBeCloseTo(antes + v);
  });

  it('efeitos ruins: tempestade para satélites e foguetes, interferência corta o clique, sobrecarga drena', () => {
    const j = jogoNoPlaneta2();
    const c = j.calc;
    const eps = j.epsAtual();
    const clique = j.cliqueAtual();
    j.iniciarAurora();
    j.absorverAurora('tempestade');
    const semEles = eps - c.ganhoUnidade.satelite * 5 - c.ganhoUnidade.foguete * 2;
    expect(j.epsAtual()).toBeCloseTo(semEles);

    const j2 = jogoNoPlaneta2();
    j2.iniciarAurora();
    j2.absorverAurora('interferencia');
    expect(j2.cliqueAtual()).toBeCloseTo(clique * 0.5);

    const j3 = jogoNoPlaneta2();
    let perdas = 0;
    j3.eventos.on('auroraPulso', ({ perda }) => (perdas += perda));
    j3.iniciarAurora();
    j3.absorverAurora('sobrecarga');
    for (let i = 0; i < 25; i++) j3.tick(1);
    expect(perdas).toBeGreaterThan(0);
    // no máximo ~10% da energia em toda a sobrecarga
    expect(perdas).toBeLessThan(1e6 * 0.11);
    expect(j3.aurora).toBe(null);
    expect(j3.temBuff('sobrecarga')).toBe(false);
  });

  it('cada pulso leva 2% da energia, no máximo 10 s de produção', () => {
    expect(perdaSobrecarga(1000, 100, 1)).toBeCloseTo(20);
    expect(perdaSobrecarga(1e9, 100, 1)).toBe(1000);
  });

  it('não aparece junto com a chuva de meteoros', () => {
    const j = jogoNoPlaneta2();
    j.iniciarChuva();
    expect(j.iniciarAurora()).toBe(false);
  });
});

describe('novidades', () => {
  it('mostra o que mudou desde a última versão vista', async () => {
    const { NOVIDADES, VERSAO_ATUAL, novidadesDesde } = await import('../src/data/novidades');
    expect(novidadesDesde(VERSAO_ATUAL)).toHaveLength(0);
    expect(novidadesDesde('')).toEqual([NOVIDADES[0]]);
    expect(new Set(NOVIDADES.map((n) => n.versao)).size).toBe(NOVIDADES.length);
  });
  it('save antigo, sem versão vista, recebe a janela de novidades', () => {
    const e = criarEstadoInicial() as unknown as Record<string, unknown>;
    delete e.versaoVista;
    expect(desserializar(JSON.stringify(e)).versaoVista).toBe('');
  });
});
