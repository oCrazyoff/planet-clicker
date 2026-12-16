/**
 * Efeitos sonoros sintetizados com Web Audio (sem arquivos) + uma trilha ambiente.
 */
export type NomeSom =
  | 'clique'
  | 'critico'
  | 'compra'
  | 'upgrade'
  | 'conquista'
  | 'planeta'
  | 'ovni'
  | 'captura'
  | 'martelo'
  | 'laser'
  | 'pulso'
  | 'erro'
  | 'colapso'
  | 'renascer'
  | 'no'
  | 'menu'
  | 'alerta'
  | 'meteoro'
  | 'impacto'
  | 'estrela'
  | 'constelacao'
  | 'aurora'
  | 'auroraBoa'
  | 'auroraRuim'
  | 'fragmento';

class Sons {
  private ctx: AudioContext | null = null;
  private mestre: GainNode | null = null;
  private musicaGanho: GainNode | null = null;
  private ruido: AudioBuffer | null = null;
  private ultimo = new Map<NomeSom, number>();
  volume = 0.6;
  volumeMusica = 0.35;
  private musicaTocando = false;

  /** Navegadores só liberam áudio depois de uma interação. */
  destravar(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.mestre = this.ctx.createGain();
      this.mestre.gain.value = this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      this.mestre.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.ruido = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.ruido.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.iniciarMusica();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  definirVolume(v: number): void {
    this.volume = v;
    if (this.mestre) this.mestre.gain.value = v;
  }

  definirVolumeMusica(v: number): void {
    this.volumeMusica = v;
    if (this.musicaGanho && this.ctx) this.musicaGanho.gain.setTargetAtTime(v * 0.18, this.ctx.currentTime, 0.5);
  }

  /** Abafa a música (colapso) ou volta ao normal. */
  abafar(sim: boolean): void {
    if (this.musicaGanho && this.ctx) {
      this.musicaGanho.gain.setTargetAtTime(sim ? 0 : this.volumeMusica * 0.18, this.ctx.currentTime, sim ? 0.3 : 1.2);
    }
  }

  private osc(tipo: OscillatorType, freq: number, inicio: number, dur: number, vol: number, freqFim?: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, inicio);
    if (freqFim) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqFim), inicio + dur);
    g.gain.setValueAtTime(0.0001, inicio);
    g.gain.exponentialRampToValueAtTime(vol, inicio + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
    o.connect(g).connect(this.mestre!);
    o.start(inicio);
    o.stop(inicio + dur + 0.02);
  }

  private chiado(inicio: number, dur: number, vol: number, freq: number, q = 1, freqFim?: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.ruido;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, inicio);
    if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, inicio + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, inicio);
    g.gain.exponentialRampToValueAtTime(vol, inicio + Math.min(0.05, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
    s.connect(f).connect(g).connect(this.mestre!);
    s.start(inicio);
    s.stop(inicio + dur + 0.05);
  }

  tocar(nome: NomeSom, opcoes: { pitch?: number; volume?: number } = {}): void {
    if (!this.ctx || !this.mestre || this.volume <= 0) return;
    const agora = this.ctx.currentTime;
    // evita empilhar o mesmo som no mesmo instante
    const ult = this.ultimo.get(nome) ?? 0;
    if (agora - ult < 0.03) return;
    this.ultimo.set(nome, agora);
    const p = opcoes.pitch ?? 1;
    const v = opcoes.volume ?? 1;
    switch (nome) {
      case 'clique':
        this.osc('sine', 520 * p, agora, 0.09, 0.22 * v, 260 * p);
        this.osc('triangle', 1040 * p, agora, 0.04, 0.05 * v);
        break;
      case 'critico':
        this.osc('square', 880 * p, agora, 0.12, 0.09 * v, 1760 * p);
        this.osc('sine', 1320 * p, agora + 0.04, 0.18, 0.12 * v);
        this.chiado(agora, 0.12, 0.12 * v, 3000);
        break;
      case 'compra':
        this.osc('triangle', 660, agora, 0.08, 0.16 * v);
        this.osc('triangle', 990, agora + 0.06, 0.12, 0.16 * v);
        break;
      case 'upgrade':
        [523, 659, 784, 1046].forEach((f, i) => this.osc('triangle', f, agora + i * 0.05, 0.18, 0.13 * v));
        break;
      case 'conquista':
        [784, 988, 1175, 1568].forEach((f, i) => this.osc('sine', f, agora + i * 0.08, 0.35, 0.12 * v));
        break;
      case 'planeta':
        [392, 523, 659, 784, 1046].forEach((f, i) => this.osc('sine', f, agora + i * 0.09, 0.9, 0.1 * v));
        this.chiado(agora, 1.2, 0.05 * v, 400, 0.5, 4000);
        break;
      case 'ovni':
        for (let i = 0; i < 6; i++) this.osc('sine', 700 + (i % 2) * 250, agora + i * 0.12, 0.14, 0.05 * v);
        break;
      case 'captura':
        this.osc('sawtooth', 300, agora, 0.35, 0.06 * v, 1800);
        [880, 1320, 1760].forEach((f, i) => this.osc('sine', f, agora + 0.1 + i * 0.06, 0.3, 0.1 * v));
        break;
      case 'martelo':
        this.osc('sine', 140, agora, 0.3, 0.4 * v, 45);
        this.chiado(agora, 0.15, 0.25 * v, 1200, 0.8);
        break;
      case 'laser':
        this.osc('sawtooth', 1800, agora, 0.25, 0.08 * v, 120);
        this.osc('square', 900, agora, 0.12, 0.04 * v, 300);
        break;
      case 'pulso':
        this.osc('sine', 90, agora, 0.9, 0.45 * v, 30);
        this.chiado(agora, 0.8, 0.12 * v, 200, 0.7, 2000);
        break;
      case 'erro':
        this.osc('square', 160, agora, 0.12, 0.05 * v, 110);
        break;
      case 'no':
        this.osc('sine', 330, agora, 0.5, 0.12 * v, 660);
        this.osc('triangle', 990, agora + 0.08, 0.4, 0.08 * v);
        break;
      case 'menu':
        this.osc('triangle', 880, agora, 0.05, 0.06 * v);
        break;
      case 'alerta':
        // sirene curta, subindo e descendo duas vezes
        for (let i = 0; i < 2; i++) {
          this.osc('sawtooth', 440, agora + i * 0.5, 0.25, 0.07 * v, 880);
          this.osc('sawtooth', 880, agora + i * 0.5 + 0.25, 0.25, 0.07 * v, 440);
        }
        break;
      case 'meteoro':
        // rocha estourando
        this.chiado(agora, 0.18, 0.3 * v, 1800 * p, 0.9, 400);
        this.osc('square', 300 * p, agora, 0.12, 0.06 * v, 80);
        this.osc('sine', 1200 * p, agora + 0.03, 0.15, 0.06 * v, 2000 * p);
        break;
      case 'impacto':
        this.osc('sine', 110, agora, 0.5, 0.5 * v, 35);
        this.chiado(agora, 0.45, 0.3 * v, 600, 0.6, 120);
        this.osc('square', 70, agora, 0.2, 0.06 * v, 40);
        break;
      case 'estrela':
        // sininho cristalino (sobe de tom a cada estrela ligada)
        this.osc('sine', 1046 * p, agora, 0.5, 0.12 * v);
        this.osc('sine', 2093 * p, agora + 0.01, 0.3, 0.04 * v);
        this.osc('triangle', 1568 * p, agora + 0.05, 0.35, 0.03 * v);
        break;
      case 'constelacao':
        [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => {
          this.osc('sine', f, agora + i * 0.07, 1.1, 0.09 * v);
          this.osc('sine', f * 2, agora + i * 0.07 + 0.01, 0.5, 0.025 * v);
        });
        this.chiado(agora, 1.2, 0.04 * v, 5000, 0.7, 9000);
        break;
      case 'aurora':
        // brilho suave subindo, como um sino de vidro distante
        [523, 659, 784, 988, 1175].forEach((f, i) => this.osc('sine', f, agora + i * 0.14, 1.4, 0.05 * v));
        this.chiado(agora, 1.6, 0.03 * v, 2500, 2, 6000);
        break;
      case 'auroraBoa':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.osc('triangle', f, agora + i * 0.06, 0.7, 0.09 * v));
        this.osc('sine', 2093, agora + 0.3, 0.6, 0.04 * v);
        break;
      case 'auroraRuim':
        this.osc('sawtooth', 330, agora, 0.7, 0.06 * v, 110);
        this.osc('sawtooth', 349, agora, 0.7, 0.05 * v, 104);
        this.chiado(agora, 0.6, 0.12 * v, 900, 0.8, 200);
        break;
      case 'fragmento':
        this.osc('sine', 1568 * p, agora, 0.25, 0.1 * v, 2093 * p);
        this.osc('triangle', 2637 * p, agora + 0.04, 0.2, 0.04 * v);
        break;
      case 'colapso':
        // vidro trincando + estrondo grave crescente
        for (let i = 0; i < 7; i++) this.chiado(agora + i * 0.07 + Math.random() * 0.04, 0.08, 0.2 * v, 4000 + Math.random() * 3000, 6);
        this.osc('sine', 60, agora + 0.4, 3.2, 0.55 * v, 25);
        this.osc('sawtooth', 45, agora + 0.6, 3.0, 0.08 * v, 20);
        this.chiado(agora + 0.5, 3.0, 0.25 * v, 300, 0.5, 60);
        break;
      case 'renascer':
        this.chiado(agora, 1.5, 0.25 * v, 100, 0.6, 6000);
        [262, 330, 392, 523, 659, 784].forEach((f, i) => this.osc('sine', f, agora + 0.3 + i * 0.07, 1.4, 0.09 * v));
        break;
    }
  }

  /** Trilha ambiente: acordes lentos com filtro, gerados na hora. */
  private iniciarMusica(): void {
    if (!this.ctx || this.musicaTocando) return;
    this.musicaTocando = true;
    const ctx = this.ctx;
    this.musicaGanho = ctx.createGain();
    this.musicaGanho.gain.value = 0;
    this.musicaGanho.gain.setTargetAtTime(this.volumeMusica * 0.18, ctx.currentTime, 3);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 900;
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoG.gain.value = 500;
    lfo.connect(lfoG).connect(filtro.frequency);
    lfo.start();
    const atraso = ctx.createDelay(1);
    atraso.delayTime.value = 0.45;
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    filtro.connect(this.musicaGanho);
    filtro.connect(atraso);
    atraso.connect(fb).connect(atraso);
    atraso.connect(this.musicaGanho);
    this.musicaGanho.connect(this.mestre!);

    const acordes = [
      [220, 277.2, 329.6, 415.3],
      [196, 246.9, 293.7, 370],
      [174.6, 220, 261.6, 329.6],
      [164.8, 207.7, 246.9, 329.6],
    ];
    let i = 0;
    const tocarAcorde = () => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const dur = 8;
      for (const f of acordes[i % acordes.length]) {
        for (const det of [-4, 4]) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.value = f / 2;
          o.detune.value = det;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.05, t + 2.5);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.5);
          o.connect(g).connect(filtro);
          o.start(t);
          o.stop(t + dur + 2);
        }
      }
      // notinhas cintilantes
      for (let k = 0; k < 3; k++) {
        const f = acordes[i % acordes.length][Math.floor(Math.random() * 4)] * 4;
        const tt = t + 1 + Math.random() * 6;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.exponentialRampToValueAtTime(0.03, tt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 1.5);
        o.connect(g).connect(atraso);
        o.start(tt);
        o.stop(tt + 1.6);
      }
      i++;
      setTimeout(tocarAcorde, dur * 1000);
    };
    tocarAcorde();
  }
}

export const sons = new Sons();
