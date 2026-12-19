/**
 * Vlastné krátke zvuky cez Web Audio. Na iPhone sa kontext odomkne prvým ťuknutím.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async unlock(): Promise<void> {
    const ctx = this.ensure();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  }

  playClick(): void {
    this.tone(520, 0.07, "triangle", 0.08);
  }

  playSnap(): void {
    this.tone(660, 0.09, "sine", 0.1);
    this.tone(880, 0.12, "sine", 0.06, 0.04);
  }

  playPop(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  playFanfare(): void {
    this.tone(523, 0.14, "triangle", 0.1);
    this.tone(659, 0.14, "triangle", 0.1, 0.12);
    this.tone(784, 0.22, "triangle", 0.12, 0.24);
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ready();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private ready(): AudioContext | null {
    if (!this.enabled) return null;
    return this.ensure();
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }
}

export const gameAudio = new GameAudio();
