const STORAGE_KEY = 'nj.settings';

let audioCtx: AudioContext | null = null;

function loadEnabled(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { chime?: boolean };
    return !!parsed.chime;
  } catch {
    return false;
  }
}

function saveEnabled(enabled: boolean): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    parsed.chime = enabled;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // abaikan
  }
}

export class Chime {
  private enabled = loadEnabled();

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    saveEnabled(enabled);
  }

  /** Panggil dari klik pengguna (tombol Mulai Napas). */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  private tone(
    freq: number,
    startOffset: number,
    duration: number,
    peak: number,
    type: OscillatorType = 'sine'
  ): void {
    if (!audioCtx) return;
    const ctx = audioCtx;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private glide(
    freqStart: number,
    freqEnd: number,
    duration: number,
    peak: number
  ): void {
    if (!audioCtx) return;
    const ctx = audioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.linearRampToValueAtTime(freqEnd, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  inhale(sec: number): void {
    if (!this.enabled || !audioCtx) return;
    // nada hangat naik pelan
    this.glide(330, 523.25, Math.min(3.6, sec * 0.9), 0.06);
  }

  hold(): void {
    if (!this.enabled || !audioCtx) return;
    // SATU ketukan netral pendek yang halus (sama untuk HOLD_IN dan HOLD_OUT)
    this.tone(440, 0, 0.35, 0.05, 'sine');
  }

  exhale(sec: number): void {
    if (!this.enabled || !audioCtx) return;
    // nada lembut turun
    this.glide(523.25, 330, Math.min(3.6, sec * 0.9), 0.06);
  }

  done(): void {
    if (!this.enabled || !audioCtx) return;
    // dentingan panjang
    this.tone(523.25, 0, 3.2, 0.06, 'sine');
    this.tone(783.99, 0.02, 3.0, 0.03, 'sine');
    this.tone(1046.5, 0.04, 2.6, 0.015, 'sine');
  }
}
