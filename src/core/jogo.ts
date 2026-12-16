/**
 * Regras do jogo: ações do jogador e passagem do tempo.
 * Não conhece a tela; avisa o que aconteceu pelos eventos.
 */
import type { Estado } from './estado';
import { criarEstadoInicial, itensZerados, nivel } from './estado';
import { Eventos, type RecompensaOvni, type ResultadoClique } from './eventos';
import {
  calcular,
  colapsoLiberado,
  condicaoOk,
  custoItem,
  custoNo,
  ganhoColapso,
  intervaloAutoclicker,
  maxCompravel,
  planetaPorEnergia,
  proximoPlaneta,
  regrasOffline,
  statusNo,
  upgradesDisponiveis,
  type Calculo,
} from './economia';
import type { ConquistaDef, ItemId, NoId, UpgradeDef } from './tipos';
import type { TipoBuff } from './estado';
import {
  EFEITO_AURORA_POR_ID,
  INTERVALO_SOBRECARGA,
  TEMPO_ESCOLHA_AURORA,
  sortearEfeitoAurora,
  type EfeitoAurora,
} from '../data/aurora';
import { ITENS, ITEM_POR_ID } from '../data/itens';
import { UPGRADE_POR_ID, UPGRADES } from '../data/upgrades';
import { CONQUISTAS } from '../data/conquistas';
import { ESPERA_GERENTE, NO_POR_ID, NOS_PRESTIGIO } from '../data/prestigio';
import { ULTIMO_PLANETA } from '../data/planetas';

/** Quantos meteoros caem numa chuva: mais a cada planeta. */
export function qtdMeteoros(planeta: number): number {
  return 8 + Math.min(planeta, 10);
}

/**
 * Energia que um meteoro leva: 3% da energia guardada, mas no máximo 30 s de produção
 * (ou 30 cliques, no começo do jogo), para não destruir uma poupança grande de uma vez.
 */
export function perdaMeteoro(energia: number, eps: number, clique: number): number {
  return Math.max(0, Math.min(energia * 0.03, Math.max(eps * 30, clique * 30)));
}

/** Energia que cada pulso da sobrecarga leva: 2% da guardada, no máximo 10 s de produção (ou 10 cliques). */
export function perdaSobrecarga(energia: number, eps: number, clique: number): number {
  return Math.max(0, Math.min(energia * 0.02, Math.max(eps * 10, clique * 10)));
}

export type QtdCompra = 1 | 10 | 100 | 'max';

export class Jogo {
  estado: Estado;
  readonly eventos = new Eventos();
  /** Combo atual (1 = sem combo). Não é salvo. */
  combo = 1;
  ovniAtivo = false;
  /** Chuva de meteoros acontecendo (não é salvo). */
  chuvaAtiva = false;
  /** Constelação no céu (não é salvo). */
  constelacaoAtiva = false;
  /** Aurora boreal: esperando a escolha do jogador, com o efeito ativo, ou nenhuma (não é salvo). */
  aurora: null | 'escolha' | 'efeito' = null;
  auroraEfeito: EfeitoAurora | null = null;
  /** Segundos que faltam da fase atual da aurora. */
  auroraRestante = 0;
  private timerSobrecarga = 0;
  /** Menu de debug: força o resultado da próxima aurora absorvida. */
  auroraForcada: EfeitoAurora | null = null;
  /** Multiplica a passagem do tempo (menu de debug). */
  velocidade = 1;

  private _calc: Calculo | null = null;
  private tempoDesdeClique = 99;
  private timerAuto = 0;
  private timerAutomacao = 0;
  private timerJuros = 0;
  private timerConquistas = 0;
  private planetaAvisado = 0;

  constructor(estado?: Estado) {
    this.estado = estado ?? criarEstadoInicial();
  }

  get calc(): Calculo {
    if (!this._calc) this._calc = calcular(this.estado);
    return this._calc;
  }

  marcarSujo(): void {
    this._calc = null;
  }

  // ---------- Multiplicadores temporários ----------

  multEco(): number {
    return nivel(this.estado, 'eco') > 0 && this.estado.stats.tempoRun < 600 ? 2 : 1;
  }

  multBuff(tipo: TipoBuff): number {
    let m = 1;
    for (const b of this.estado.buffs) if (b.tipo === tipo) m *= b.mult;
    return m;
  }

  temBuff(tipo: TipoBuff): boolean {
    return this.estado.buffs.some((b) => b.tipo === tipo);
  }

  /** Produção dos itens, sem os satélites e foguetes durante a tempestade solar. */
  private epsBase(): number {
    const c = this.calc;
    if (!this.temBuff('tempestade')) return c.eps;
    const it = this.estado.itens;
    return Math.max(0, c.eps - c.ganhoUnidade.satelite * it.satelite - c.ganhoUnidade.foguete * it.foguete);
  }

  epsAtual(): number {
    return this.epsBase() * this.multBuff('producao') * this.multEco();
  }

  /** Multiplicador dos preços de itens (Engenharia + Desconto celeste). */
  desconto(): number {
    return this.calc.desconto * this.multBuff('desconto');
  }

  /** Preço de um upgrade agora (com o Desconto celeste). */
  custoUpgrade(u: UpgradeDef): number {
    const m = this.multBuff('desconto');
    return m === 1 ? u.custo : Math.ceil(u.custo * m);
  }

  cliqueAtual(): number {
    const c = this.calc;
    const base = c.clique - c.eps * c.pctEps + this.epsAtual() * c.pctEps;
    return base * this.combo * this.multBuff('clique') * this.multEco();
  }

  // ---------- Ações ----------

  private ganhar(valor: number): void {
    const e = this.estado;
    e.energia += valor;
    e.energiaRun += valor;
    e.energiaVida += valor;
    this.checarPlaneta();
  }

  clicar(auto = false): ResultadoClique | null {
    const e = this.estado;
    if (e.noHorizonte) return null;
    const c = this.calc;
    if (!auto && c.comboMax > 1) {
      if (this.tempoDesdeClique < 0.6) this.combo = Math.min(c.comboMax, this.combo + 0.03);
    }
    if (!auto) this.tempoDesdeClique = 0;
    const critico = Math.random() < c.chanceCrit;
    const valor = this.cliqueAtual() * (critico ? c.multCrit : 1);
    e.stats.cliquesRun++;
    e.stats.cliquesVida++;
    if (critico) {
      e.stats.criticosRun++;
      e.stats.criticosVida++;
    }
    if (valor > e.stats.maiorClique) e.stats.maiorClique = valor;
    this.ganhar(valor);
    const res: ResultadoClique = { valor, critico, auto, combo: this.combo };
    this.eventos.emit('clique', res);
    return res;
  }

  qtdParaComprar(id: ItemId, qtd: QtdCompra | number): number {
    if (qtd !== 'max') return qtd;
    return Math.max(1, maxCompravel(ITEM_POR_ID[id], this.estado.itens[id], this.estado.energia, this.desconto()));
  }

  custoCompra(id: ItemId, qtd: QtdCompra): number {
    const n = this.qtdParaComprar(id, qtd);
    return custoItem(ITEM_POR_ID[id], this.estado.itens[id], n, this.desconto());
  }

  comprarItem(id: ItemId, qtd: QtdCompra | number = 1, auto = false): boolean {
    const e = this.estado;
    if (e.noHorizonte) return false;
    const n = this.qtdParaComprar(id, qtd);
    const custo = custoItem(ITEM_POR_ID[id], e.itens[id], n, this.desconto());
    if (custo > e.energia) return false;
    e.energia -= custo;
    e.itens[id] += n;
    if (!e.itensVistos.includes(id)) e.itensVistos.push(id);
    this.marcarSujo();
    this.eventos.emit('compraItem', { item: id, qtd: n, total: e.itens[id], auto });
    return true;
  }

  /** Compra em Lote: todos os upgrades que couberem, do mais barato ao mais caro. Devolve quantos comprou. */
  comprarTodosUpgrades(): number {
    if (nivel(this.estado, 'compraLote') === 0) return 0;
    let n = 0;
    for (const u of [...upgradesDisponiveis(this.estado)].sort((a, b) => a.custo - b.custo)) {
      if (this.custoUpgrade(u) > this.estado.energia) break;
      if (this.comprarUpgrade(u.id, n > 0)) n++;
    }
    return n;
  }

  comprarUpgrade(id: string, auto = false): boolean {
    const e = this.estado;
    const u = UPGRADE_POR_ID[id];
    if (!u || e.noHorizonte || e.upgrades.includes(id)) return false;
    const custo = this.custoUpgrade(u);
    if (!condicaoOk(e, u.desbloqueio) || e.energia < custo) return false;
    e.energia -= custo;
    e.upgrades.push(id);
    this.marcarSujo();
    this.eventos.emit('compraUpgrade', { id, auto });
    return true;
  }

  comprarNo(id: NoId): boolean {
    const e = this.estado;
    if (statusNo(e, id) !== 'disponivel') return false;
    e.materiaEscura -= custoNo(e, id);
    e.prestigio[id] = (e.prestigio[id] ?? 0) + 1;
    this.marcarSujo();
    this.eventos.emit('compraNo', { id });
    return true;
  }

  // ---------- Planetas ----------

  /** Avisa uma vez quando a energia da run descobre o próximo planeta. */
  private checarPlaneta(): void {
    const e = this.estado;
    const p = planetaPorEnergia(e);
    if (p > e.planeta && p > this.planetaAvisado) {
      this.planetaAvisado = p;
      this.eventos.emit('planetaDescoberto', { indice: e.planeta + 1 });
    }
  }

  proximoPlaneta() {
    return proximoPlaneta(this.estado);
  }

  /**
   * Energia que os agentes e o gerente deixam guardada: com o próximo planeta descoberto,
   * eles só gastam o que passar do preço da viagem, para o jogador conseguir viajar.
   */
  reservaPlaneta(): number {
    const e = this.estado;
    if (e.noHorizonte) return 0;
    const prox = proximoPlaneta(e);
    return prox.situacao === 'disponivel' ? prox.custo : 0;
  }

  /** Compra a viagem para o próximo planeta. */
  viajar(): boolean {
    const e = this.estado;
    const prox = proximoPlaneta(e);
    if (e.noHorizonte || prox.situacao !== 'disponivel' || !prox.def || e.energia < prox.custo) return false;
    e.energia -= prox.custo;
    const anterior = e.planeta;
    e.planeta = prox.def.indice;
    e.planetaMaxVida = Math.max(e.planetaMaxVida, e.planeta);
    this.marcarSujo();
    this.eventos.emit('planeta', { indice: e.planeta, anterior });
    this.checarConquistas();
    if (e.planeta === ULTIMO_PLANETA && !e.finalVisto) {
      e.finalVisto = true;
      this.eventos.emit('final', {});
    }
    return true;
  }

  // ---------- OVNI ----------

  private agendarOvni(): void {
    this.estado.proximoOvni = (60 + Math.random() * 90) / this.calc.freqOvni;
  }

  /** O palco avisa quando o OVNI saiu da tela (capturado ou não). */
  ovniTerminou(): void {
    this.ovniAtivo = false;
  }

  capturarOvni(pequeno = false): RecompensaOvni {
    const e = this.estado;
    const c = this.calc;
    const energiaBase = Math.max(this.epsAtual() * 600, c.clique * 300, 50);
    let recompensa: RecompensaOvni;
    if (pequeno) {
      recompensa = { tipo: 'energia', valor: energiaBase * 0.25 };
    } else {
      const sorteio = Math.random();
      const sortudo = nivel(e, 'abducao') > 0;
      if (!sortudo && sorteio < 0.5) recompensa = { tipo: 'energia', valor: energiaBase };
      else if (sorteio < (sortudo ? 0.7 : 0.85)) recompensa = { tipo: 'producao', mult: 7, duracao: 30 * c.duracaoOvni };
      else recompensa = { tipo: 'clique', mult: 50, duracao: 10 * c.duracaoOvni };
    }
    if (recompensa.tipo === 'energia') this.ganhar(recompensa.valor);
    else e.buffs.push({ tipo: recompensa.tipo, mult: recompensa.mult, restante: recompensa.duracao, total: recompensa.duracao });
    e.stats.ovnis++;
    this.eventos.emit('ovniCapturado', { recompensa, pequeno });
    return recompensa;
  }

  // ---------- Constelação ----------

  private agendarConstelacao(): void {
    this.estado.proximaConstelacao = 120 + Math.random() * 120;
  }

  /** Mostra uma constelação agora (também usado pelo menu de debug). */
  iniciarConstelacao(): boolean {
    if (this.constelacaoAtiva || this.estado.noHorizonte) return false;
    this.constelacaoAtiva = true;
    this.agendarConstelacao();
    this.eventos.emit('constelacao', {});
    return true;
  }

  /** Não coube no céu agora (loja aberta numa tela pequena, por exemplo): tenta de novo logo. */
  constelacaoAdiada(): void {
    this.constelacaoAtiva = false;
    this.estado.proximaConstelacao = 20;
  }

  /** O palco avisa quando a constelação sumiu do céu (completa ou não). */
  constelacaoTerminou(): void {
    this.constelacaoAtiva = false;
  }

  /**
   * Todas as estrelas ligadas: recompensa igual à do OVNI (energia, produção ou cliques turbinados),
   * com um pouco mais de energia por estrela do desenho.
   */
  completarConstelacao(estrelas: number, nome: string): RecompensaOvni {
    const e = this.estado;
    const c = this.calc;
    const energiaBase = Math.max(this.epsAtual() * 600, c.clique * 300, 50) * (0.6 + estrelas * 0.08);
    const sorteio = Math.random();
    let recompensa: RecompensaOvni;
    if (sorteio < 0.5) recompensa = { tipo: 'energia', valor: energiaBase };
    else if (sorteio < 0.85) recompensa = { tipo: 'producao', mult: 7, duracao: 30 * c.duracaoOvni };
    else recompensa = { tipo: 'clique', mult: 50, duracao: 10 * c.duracaoOvni };
    if (recompensa.tipo === 'energia') this.ganhar(recompensa.valor);
    else e.buffs.push({ tipo: recompensa.tipo, mult: recompensa.mult, restante: recompensa.duracao, total: recompensa.duracao });
    e.stats.constelacoes++;
    this.eventos.emit('constelacaoCompleta', { recompensa, nome });
    return recompensa;
  }

  // ---------- Chuva de meteoros (evento ruim) ----------

  private agendarChuva(): void {
    this.estado.proximaChuva = 180 + Math.random() * 150;
  }

  /** Começa uma chuva agora (também usado pelo menu de debug). */
  iniciarChuva(): boolean {
    if (this.chuvaAtiva || this.estado.noHorizonte) return false;
    this.chuvaAtiva = true;
    this.agendarChuva();
    this.eventos.emit('chuva', { qtd: qtdMeteoros(this.estado.planeta) });
    return true;
  }

  /** Energia que cada meteoro não defendido leva. */
  perdaMeteoro(): number {
    return perdaMeteoro(this.estado.energia, this.epsAtual(), this.cliqueAtual());
  }

  /** Um meteoro bateu no planeta: perde energia (nunca abaixo de zero). */
  meteoroAtingiu(): number {
    const e = this.estado;
    const perda = Math.min(e.energia, this.perdaMeteoro());
    e.energia -= perda;
    this.eventos.emit('meteoroAtingiu', { perda });
    return perda;
  }

  /** O jogador (ou um canhão) destruiu um meteoro: os fragmentos valem um clique. */
  meteoroDestruido(): number {
    const valor = this.cliqueAtual();
    this.estado.stats.meteoros++;
    this.ganhar(valor);
    return valor;
  }

  /** O palco avisa quando a chuva acaba. Defender todos dá um bônus. */
  chuvaTerminou(total: number, atingidos: number, cancelada = false): void {
    if (!this.chuvaAtiva) return;
    this.chuvaAtiva = false;
    let bonus = 0;
    if (!cancelada && total > 0 && atingidos === 0) {
      bonus = Math.max(this.epsAtual() * 30, this.cliqueAtual() * 15);
      this.ganhar(bonus);
    }
    this.eventos.emit('chuvaFim', { total, atingidos, bonus, cancelada });
  }

  // ---------- Aurora boreal (aposta: pode ser boa ou ruim) ----------

  private agendarAurora(): void {
    this.estado.proximaAurora = 240 + Math.random() * 180;
  }

  /** A aurora aparece no céu (também usado pelo menu de debug). */
  iniciarAurora(): boolean {
    if (this.aurora || this.chuvaAtiva || this.estado.noHorizonte) return false;
    this.aurora = 'escolha';
    this.auroraEfeito = null;
    this.auroraRestante = TEMPO_ESCOLHA_AURORA;
    this.agendarAurora();
    this.eventos.emit('aurora', {});
    return true;
  }

  /**
   * O jogador absorveu a aurora: sorteia o efeito (70% bom) e aplica.
   * `forcar` escolhe o efeito (menu de debug).
   */
  absorverAurora(forcar?: EfeitoAurora): EfeitoAurora | null {
    if (this.aurora !== 'escolha') return null;
    const e = this.estado;
    const semTempestade = e.itens.satelite + e.itens.foguete === 0;
    forcar ??= this.auroraForcada ?? undefined;
    const def = forcar ? EFEITO_AURORA_POR_ID[forcar] : sortearEfeitoAurora(Math.random(), Math.random(), semTempestade);
    const d = def.duracao;
    const buff = (tipo: TipoBuff, mult: number) => e.buffs.push({ tipo, mult, restante: d, total: d });
    switch (def.id) {
      case 'energia':
        buff('producao', 2);
        break;
      case 'clique':
        buff('clique', 5);
        break;
      case 'desconto':
        buff('desconto', 0.8);
        break;
      case 'tempestade':
        buff('tempestade', 1);
        break;
      case 'interferencia':
        buff('clique', 0.5);
        break;
      case 'sobrecarga':
        buff('sobrecarga', 1);
        this.timerSobrecarga = 0;
        break;
      case 'fragmentos':
        break; // o palco solta os cristais
    }
    this.aurora = 'efeito';
    this.auroraEfeito = def.id;
    this.auroraRestante = d;
    e.stats.auroras++;
    this.eventos.emit('auroraResultado', { efeito: def.id, bom: def.bom, duracao: d });
    return def.id;
  }

  /** O jogador deixou a aurora passar (ou o tempo de escolher acabou). */
  ignorarAurora(): void {
    if (this.aurora !== 'escolha') return;
    this.aurora = null;
    this.eventos.emit('auroraFim', { ignorada: true });
  }

  /** O palco não conseguiu mostrar a aurora (aba escondida, animação): some sem efeito. */
  cancelarAurora(): void {
    if (!this.aurora) return;
    this.aurora = null;
    this.auroraEfeito = null;
    this.eventos.emit('auroraFim', { ignorada: true });
  }

  private terminarAurora(): void {
    this.aurora = null;
    this.auroraEfeito = null;
    this.eventos.emit('auroraFim', { ignorada: false });
  }

  /** Valor de cada fragmento de luz: ~6 s de produção ou 5 cliques. */
  valorFragmento(): number {
    return Math.max(this.epsAtual() * 6, this.cliqueAtual() * 5, 10);
  }

  /** O jogador tocou num fragmento de luz. */
  coletarFragmento(): number {
    const valor = this.valorFragmento();
    this.ganhar(valor);
    return valor;
  }

  /** Energia que cada pulso da sobrecarga leva. */
  perdaSobrecarga(): number {
    return perdaSobrecarga(this.estado.energia, this.epsAtual(), this.cliqueAtual());
  }

  private pulsoSobrecarga(): void {
    const e = this.estado;
    const perda = Math.min(e.energia, this.perdaSobrecarga());
    e.energia -= perda;
    this.eventos.emit('auroraPulso', { perda });
  }

  // ---------- Prestígio ----------

  ganhoColapso(): number {
    return ganhoColapso(this.estado.energiaRun);
  }

  podeColapsar(): boolean {
    return colapsoLiberado(this.estado) && this.ganhoColapso() > 0 && !this.estado.noHorizonte;
  }

  colapsar(): number {
    if (!this.podeColapsar()) return 0;
    const e = this.estado;
    const ganho = this.ganhoColapso();
    const tempo = e.stats.tempoRun;
    e.stats.melhorColapso = e.stats.melhorColapso === null ? tempo : Math.min(e.stats.melhorColapso, tempo);
    e.colapsos++;
    e.materiaEscura += ganho;
    e.materiaEscuraVida += ganho;
    this.reiniciarRun();
    e.noHorizonte = true;
    this.checarConquistas();
    this.eventos.emit('colapso', { ganho });
    return ganho;
  }

  private reiniciarRun(): void {
    const e = this.estado;
    e.energia = 0;
    e.energiaRun = 0;
    e.itens = itensZerados();
    e.upgrades = nivel(e, 'patentes') > 0 ? e.upgrades.filter((id) => UPGRADE_POR_ID[id]?.tier === 1) : [];
    e.itensVistos = ['luva'];
    e.stats.cliquesRun = 0;
    e.stats.criticosRun = 0;
    e.stats.tempoRun = 0;
    e.buffs = [];
    this.chuvaAtiva = false;
    this.constelacaoAtiva = false;
    if (this.aurora) this.cancelarAurora();
    this.combo = 1;
    e.planeta = 1;
    this.planetaAvisado = 0;
    this.marcarSujo();
  }

  /** Sai do buraco negro e começa uma run nova. */
  renascer(): void {
    const e = this.estado;
    if (!e.noHorizonte) return;
    e.noHorizonte = false;
    e.horizonteVisto = true;
    if (nivel(e, 'kit') > 0) {
      e.itens.luva = 10;
      e.itens.drone = 10;
      e.itensVistos = ['luva', 'drone'];
    }
    // Ponto de Partida: cada base comprada adianta um planeta
    e.planeta = 1 + (['atalho', 'baseGlacius', 'baseVulcanis', 'baseAurora'] as const).filter((id) => nivel(e, id) > 0).length;
    e.planetaMaxVida = Math.max(e.planetaMaxVida, e.planeta);
    this.agendarOvni();
    this.marcarSujo();
    this.eventos.emit('renascer', {});
  }

  // ---------- Tempo ----------

  tick(dt: number): void {
    dt *= this.velocidade;
    const e = this.estado;
    e.stats.tempoJogado += dt;
    if (e.noHorizonte) return;
    e.stats.tempoRun += dt;

    this.ganhar(this.epsAtual() * dt);

    // sobrecarga da aurora: um pulso a cada poucos segundos
    if (this.temBuff('sobrecarga')) {
      this.timerSobrecarga += dt;
      if (this.timerSobrecarga >= INTERVALO_SOBRECARGA) {
        this.timerSobrecarga -= INTERVALO_SOBRECARGA;
        this.pulsoSobrecarga();
      }
    }

    // buffs
    if (e.buffs.length) {
      for (const b of e.buffs) b.restante -= dt;
      e.buffs = e.buffs.filter((b) => b.restante > 0);
    }

    // combo
    this.tempoDesdeClique += dt;
    if (this.combo > 1 && this.tempoDesdeClique > 1) {
      const queda = this.calc.comboLento ? 0.15 : 0.4;
      this.combo = Math.max(1, this.combo - queda * dt);
    }

    // auto-clicker
    const intervalo = intervaloAutoclicker(e);
    if (intervalo > 0) {
      this.timerAuto += dt;
      let n = 0;
      while (this.timerAuto >= intervalo && n < 20) {
        this.timerAuto -= intervalo;
        this.clicar(true);
        n++;
      }
      if (this.timerAuto > intervalo) this.timerAuto = 0;
    }

    // automações (1 vez por segundo)
    this.timerAutomacao += dt;
    if (this.timerAutomacao >= 1) {
      this.automacoes(this.timerAutomacao);
      this.timerAutomacao = 0;
      this.atualizarVistos();
    }

    // juros
    const juros = nivel(e, 'juros');
    if (juros > 0) {
      this.timerJuros += dt;
      if (this.timerJuros >= 60) {
        this.timerJuros = 0;
        this.ganhar(Math.min(e.energia * 0.01 * juros, this.epsAtual() * 600));
      }
    }

    // aurora: tempo para escolher e duração do efeito
    if (this.aurora) {
      this.auroraRestante -= dt;
      if (this.auroraRestante <= 0) {
        if (this.aurora === 'escolha') this.ignorarAurora();
        else this.terminarAurora();
      }
    }

    // OVNI
    if (e.planeta >= 3 && !this.ovniAtivo && !this.aurora && !this.constelacaoAtiva) {
      e.proximoOvni -= dt;
      if (e.proximoOvni <= 0) {
        this.ovniAtivo = true;
        this.agendarOvni();
        this.eventos.emit('ovni', { frota: Math.random() < this.calc.chanceFrota });
      }
    }

    // Chuva de meteoros (planeta 2 em diante, nunca junto com o OVNI)
    if (e.planeta >= 2 && !this.chuvaAtiva && !this.ovniAtivo && !this.aurora && !this.constelacaoAtiva) {
      e.proximaChuva -= dt;
      if (e.proximaChuva <= 0) this.iniciarChuva();
    }

    // Aurora boreal (planeta 2 em diante, sozinha no céu)
    if (e.planeta >= 2 && !this.chuvaAtiva && !this.ovniAtivo && !this.aurora && !this.constelacaoAtiva) {
      e.proximaAurora -= dt;
      if (e.proximaAurora <= 0) this.iniciarAurora();
    }

    // Constelação (desde o começo, nunca junto com o OVNI ou a chuva)
    if (!this.constelacaoAtiva && !this.ovniAtivo && !this.chuvaAtiva && !this.aurora) {
      e.proximaConstelacao -= dt;
      if (e.proximaConstelacao <= 0) this.iniciarConstelacao();
    }

    this.timerConquistas += dt;
    if (this.timerConquistas >= 0.5) {
      this.timerConquistas = 0;
      this.checarConquistas();
    }
  }

  /** Agentes Cósmicos e Gerente de Upgrades (roda 1 vez por segundo de jogo). */
  private automacoes(passou: number): void {
    const e = this.estado;
    // cada agente compra até 10 do seu item por vez, dentro do orçamento configurado
    const agentes = nivel(e, 'agentes');
    // com um planeta descoberto, guardam o preço da viagem e só gastam o que sobrar
    const livre = () => Math.max(0, e.energia - this.reservaPlaneta());
    for (let i = 0; i < agentes && i < ITENS.length; i++) {
      const item = ITENS[i];
      const cfg = e.agentes[item.id];
      if (!cfg?.ativo) continue;
      const tenho = e.itens[item.id];
      const limite = cfg.meta > 0 ? Math.max(0, cfg.meta - tenho) : 10;
      const orcamento = livre() * cfg.gasto;
      let n = 0;
      while (n < Math.min(10, limite) && custoItem(item, tenho, n + 1, this.desconto()) <= orcamento) n++;
      if (n > 0) this.comprarItem(item.id, n, true);
    }
    // gerente: um upgrade a cada intervalo (ou assim que der, no nível máximo)
    const lvGerente = nivel(e, 'gerente');
    if (lvGerente > 0 && e.gerente.ativo) {
      // a espera nunca passa do intervalo do nível atual (subir de nível encurta na hora)
      e.gerente.espera = Math.max(0, Math.min(e.gerente.espera, ESPERA_GERENTE[lvGerente]) - passou);
      if (e.gerente.espera <= 0) {
        // no nível máximo compra de uma vez todos que cabem no orçamento; antes disso, 1 por intervalo
        let orcamento = livre() * e.gerente.gasto;
        const maximo = ESPERA_GERENTE[lvGerente] === 0 ? 50 : 1;
        for (let k = 0; k < maximo; k++) {
          const u = upgradesDisponiveis(e)[0];
          if (!u) break;
          const custo = this.custoUpgrade(u);
          if (custo > orcamento || !this.comprarUpgrade(u.id, true)) break;
          orcamento -= custo;
          e.gerente.espera = ESPERA_GERENTE[lvGerente];
        }
      }
    }
  }

  private atualizarVistos(): void {
    const e = this.estado;
    for (const item of ITENS) {
      if (!e.itensVistos.includes(item.id) && e.energia >= item.custoBase * 0.5) e.itensVistos.push(item.id);
    }
  }

  private conquistaOk(c: ConquistaDef): boolean {
    const e = this.estado;
    const d = c.condicao;
    switch (d.tipo) {
      case 'QTD_ITEM':
        return e.itens[d.item] >= d.qtd;
      case 'CLIQUES_VIDA':
        return e.stats.cliquesVida >= d.qtd;
      case 'CRITICOS_VIDA':
        return e.stats.criticosVida >= d.qtd;
      case 'PLANETA':
        return e.planetaMaxVida >= d.planeta;
      case 'COLAPSOS':
        return e.colapsos >= d.qtd;
      case 'OVNIS':
        return e.stats.ovnis >= d.qtd;
      case 'ENERGIA_VIDA':
        return e.energiaVida >= d.qtd;
      case 'COLAPSO_RAPIDO':
        return e.colapsos > 1 && e.stats.melhorColapso !== null && e.stats.melhorColapso <= d.segundos;
      case 'TODOS_UPGRADES':
        return e.upgrades.length >= UPGRADES.length;
      case 'ARVORE_COMPLETA':
        return NOS_PRESTIGIO.every((n) => nivel(e, n.id) >= n.niveisMax);
    }
  }

  checarConquistas(): void {
    const e = this.estado;
    for (const c of CONQUISTAS) {
      if (e.conquistas.includes(c.id)) continue;
      if (this.conquistaOk(c)) {
        e.conquistas.push(c.id);
        this.marcarSujo();
        this.eventos.emit('conquista', { id: c.id });
      }
    }
    // 100% das conquistas = zerou o jogo (uma vez por partida)
    if (e.zeradoEm === null && e.conquistas.length >= CONQUISTAS.length) {
      e.zeradoEm = e.stats.tempoJogado;
      e.recordes.zerados++;
      if (!e.usouDebug && (e.recordes.melhorTempo === null || e.zeradoEm < e.recordes.melhorTempo)) {
        e.recordes.melhorTempo = e.zeradoEm;
      }
      this.marcarSujo();
      this.eventos.emit('zerou', {});
    }
  }

  /** Aplica o ganho de quando o jogo estava fechado. */
  aplicarOffline(agora = Date.now()): { segundos: number; ganho: number } {
    const e = this.estado;
    if (e.noHorizonte) return { segundos: 0, ganho: 0 };
    const { pct, limiteHoras } = regrasOffline(e);
    const segundos = Math.min(Math.max(0, (agora - e.salvoEm) / 1000), limiteHoras * 3600);
    if (segundos < 10) return { segundos: 0, ganho: 0 };
    const ganho = this.calc.eps * segundos * pct;
    this.ganhar(ganho);
    return { segundos, ganho };
  }

  descricaoNo(id: NoId): string {
    return NO_POR_ID[id].descricao;
  }
}
