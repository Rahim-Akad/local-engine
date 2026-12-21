// Процедурный звук на WebAudio: SFX-синты и генеративная музыка.
// Ноль зависимостей и нулевой вес (ТЗ §3); лицензии — CC0 by construction.
type SfxName = "jump" | "stomp" | "coin" | "damage" | "flag" | "respawn" | "spring";

// Паттерны: midi-ноты, 0 = пауза; бас — отдельная линия на каждый 4-й шаг.
const TEMPO = 0.22; // сек на шаг
const TRACKS: number[][] = [
  [60, 0, 64, 0, 67, 0, 72, 0, 67, 0, 64, 0, 62, 0, 64, 0],
  [57, 0, 60, 62, 0, 65, 0, 69, 0, 65, 62, 0, 60, 0, 57, 0],
  [64, 67, 0, 71, 0, 74, 0, 71, 67, 0, 64, 0, 62, 0, 60, 0],
];
const BASS: number[][] = [
  [36, 0, 43, 0, 36, 0, 41, 0],
  [33, 0, 40, 0, 33, 0, 38, 0],
  [40, 0, 47, 0, 40, 0, 45, 0],
];

const midiToHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private voices = 0;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;
  private track = 0;
  private sfxVol = 0.5;
  private musicVol = 0.25;
  musicRunning = false;

  readonly maxVoices = 8;

  get activeVoices(): number {
    return this.voices;
  }

  get musicStep(): number {
    return this.step;
  }

  get ctxState(): string | null {
    return this.ctx?.state ?? null;
  }

  get volumes(): { sfx: number; music: number } {
    return { sfx: this.sfxBus?.gain.value ?? 0, music: this.musicBus?.gain.value ?? 0 };
  }

  resume(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.sfxBus = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus.connect(this.ctx.destination);
      this.musicBus.connect(this.ctx.destination);
      this.sfxBus.gain.value = this.sfxVol;
      this.musicBus.gain.value = this.musicVol;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVol = sfx;
    this.musicVol = music;
    if (this.sfxBus) this.sfxBus.gain.value = sfx;
    if (this.musicBus) this.musicBus.gain.value = music;
  }

  playSfx(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.voices >= this.maxVoices) return;
    this.voices += 1;
    const t = ctx.currentTime;
    const release = (): void => {
      this.voices -= 1;
    };

    switch (name) {
      case "jump":
        this.blip(300, 620, "square", 0.12, t, release);
        break;
      case "coin":
        this.blip(880, 1320, "triangle", 0.09, t, release);
        break;
      case "stomp":
        this.noise(0.08, t, release);
        this.blip(140, 60, "sine", 0.15, t, release);
        break;
      case "damage":
        this.blip(220, 80, "sawtooth", 0.25, t, release);
        break;
      case "flag":
        this.blip(660, 660, "square", 0.1, t, release);
        this.blip(830, 830, "square", 0.1, t + 0.1, release);
        this.blip(990, 990, "square", 0.22, t + 0.2, release);
        break;
      case "respawn":
        this.blip(420, 200, "sine", 0.2, t, release);
        break;
      case "spring":
        this.blip(200, 700, "sine", 0.18, t, release);
        break;
    }
  }

  startMusic(track: number): void {
    this.resume();
    if (!this.ctx || this.musicRunning) return;
    this.track = track % TRACKS.length;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.musicRunning = true;
    this.musicTimer = setInterval(() => this.schedule(), 50);
  }

  stopMusic(): void {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicRunning = false;
  }

  // Планировщик с lookahead: каждый луп ставится заранее — щелчков на стыке нет.
  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    while (this.nextTime < ctx.currentTime + 0.2) {
      const melody = TRACKS[this.track][this.step % TRACKS[0].length];
      const bass = BASS[this.track][Math.floor(this.step / 2) % BASS[0].length];
      if (melody > 0) this.note(melody, this.nextTime, 0.18, "square", 0.5);
      if (bass > 0 && this.step % 2 === 0) this.note(bass, this.nextTime, 0.3, "triangle", 0.7);
      this.nextTime += TEMPO;
      this.step += 1;
    }
  }

  private note(midi: number, when: number, dur: number, type: OscillatorType, gain: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = midiToHz(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain * 0.25, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g).connect(this.musicBus);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private blip(
    from: number,
    to: number,
    type: OscillatorType,
    dur: number,
    when: number,
    done: () => void,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    osc.connect(g).connect(this.sfxBus);
    osc.start(when);
    osc.stop(when + dur + 0.02);
    osc.onended = done;
  }

  private noise(dur: number, when: number, done: () => void): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    src.connect(g).connect(this.sfxBus);
    src.start(when);
    src.onended = done;
  }
}

export const audio = new AudioEngine();
