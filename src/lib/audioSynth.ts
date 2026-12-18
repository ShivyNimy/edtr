/**
 * Pure PCM synthesizer for built-in starter music loops & SFX.
 * Generates clean 16-bit mono WAV files with zero external network dependencies.
 */

export const SYNTH_SAMPLE_RATE = 22050;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function softClip(x: number): number {
  return Math.tanh(x * 1.15);
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addPluckNote(
  buf: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  freq: number,
  amp: number,
  brightness = 0.35,
): void {
  const start = Math.floor(startSec * sr);
  const len = Math.floor(durSec * sr);
  const end = Math.min(buf.length, start + len);
  const attack = Math.max(1, Math.floor(0.008 * sr));
  for (let i = Math.max(0, start); i < end; i++) {
    const n = i - start;
    const t = n / sr;
    const env = (n < attack ? n / attack : 1) * Math.exp(-t * (3.6 / Math.max(0.18, durSec)));
    const phase = 2 * Math.PI * freq * t;
    const harm = Math.sin(phase * 2) * brightness * Math.exp(-t * 9) + Math.sin(phase * 3) * 0.1 * Math.exp(-t * 14);
    buf[i] += (Math.sin(phase) + harm) * env * amp;
  }
}

function addPadChord(
  buf: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  freqs: number[],
  amp: number,
  warmth = 0.25,
): void {
  const start = Math.floor(startSec * sr);
  const len = Math.floor(durSec * sr);
  const end = Math.min(buf.length, start + len);
  const fade = Math.min(len * 0.28, 0.38 * sr);
  for (let i = Math.max(0, start); i < end; i++) {
    const n = i - start;
    const t = n / sr;
    let env = 1;
    if (n < fade) env = n / fade;
    else if (len - n < fade) env = (len - n) / fade;
    env = env * env * (3 - 2 * env);

    let sum = 0;
    for (let k = 0; k < freqs.length; k++) {
      const f = freqs[k];
      const detune = 1 + (k % 2 === 0 ? 0.0018 : -0.0018);
      sum += Math.sin(2 * Math.PI * f * t) * 0.65;
      sum += Math.sin(2 * Math.PI * f * detune * t) * 0.35;
      sum += Math.sin(4 * Math.PI * f * t) * warmth;
    }
    buf[i] += (sum / freqs.length) * env * amp;
  }
}

function addKick(buf: Float32Array, sr: number, startSec: number, amp: number): void {
  const start = Math.floor(startSec * sr);
  const len = Math.floor(0.22 * sr);
  const end = Math.min(buf.length, start + len);
  let phase = 0;
  for (let i = Math.max(0, start); i < end; i++) {
    const t = (i - start) / sr;
    const freq = 48 + 95 * Math.exp(-t * 28);
    phase += (2 * Math.PI * freq) / sr;
    const env = Math.exp(-t * 14) * Math.min(1, t / 0.003);
    buf[i] += Math.sin(phase) * env * amp;
  }
}

function addShaker(buf: Float32Array, sr: number, startSec: number, amp: number, rng: () => number): void {
  const start = Math.floor(startSec * sr);
  const len = Math.floor(0.055 * sr);
  const end = Math.min(buf.length, start + len);
  let prev = 0;
  for (let i = Math.max(0, start); i < end; i++) {
    const t = (i - start) / sr;
    const white = rng() * 2 - 1;
    const hp = white - prev * 0.72;
    prev = white;
    const env = Math.exp(-t * 58) * Math.min(1, t / 0.004);
    buf[i] += hp * env * amp;
  }
}

function applyOnePoleLowpass(buf: Float32Array, sr: number, cutoffHz: number): void {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sr;
  const alpha = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += alpha * (buf[i] - y);
    buf[i] = y;
  }
}

function applyEdgeFades(buf: Float32Array, sr: number, fadeSec = 0.03): void {
  const n = Math.min(Math.floor(fadeSec * sr), Math.floor(buf.length / 4));
  for (let i = 0; i < n; i++) {
    const g = i / n;
    buf[i] *= g;
    buf[buf.length - 1 - i] *= g;
  }
}

export function synthesizeAudioSamples(synthId: string, sampleRate = SYNTH_SAMPLE_RATE): Float32Array {
  const rng = seededRandom(4207);

  if (synthId === 'sunny-plucks') {
    const duration = 12;
    const buf = new Float32Array(Math.floor(duration * sampleRate));
    const beat = 0.5; // 120 BPM
    // Cmaj7 - Am7 - Fmaj7 - G6 (6 bars -> 24 beats -> 12s)
    const chords = [
      [60, 64, 67, 71],
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [55, 59, 62, 64],
      [60, 64, 67, 71],
      [55, 59, 62, 67],
    ];
    const melody = [72, 74, 76, 79, 76, 74, 72, 69, 72, 74, 76, 72, 74, 76, 79, 74];

    for (let bar = 0; bar < chords.length; bar++) {
      const barStart = bar * 4 * beat;
      const chord = chords[bar];
      addPadChord(buf, sampleRate, barStart, 4 * beat, chord.map(midiToFreq), 0.19, 0.14);
      // Warm bass on beat 1 & 3
      addPluckNote(buf, sampleRate, barStart, 0.9, midiToFreq(chord[0] - 12), 0.28, 0.08);
      addPluckNote(buf, sampleRate, barStart + 2 * beat, 0.9, midiToFreq(chord[0] - 12), 0.22, 0.08);
      // Arpeggio plucks
      for (let step = 0; step < 8; step++) {
        const note = chord[step % chord.length] + (step >= 4 ? 12 : 0);
        addPluckNote(buf, sampleRate, barStart + step * (beat / 2), 0.42, midiToFreq(note), 0.16, 0.32);
      }
      // Gentle melody bounce
      const m1 = melody[(bar * 2) % melody.length];
      const m2 = melody[(bar * 2 + 1) % melody.length];
      addPluckNote(buf, sampleRate, barStart + beat, 0.65, midiToFreq(m1), 0.15, 0.25);
      addPluckNote(buf, sampleRate, barStart + 2.5 * beat, 0.75, midiToFreq(m2), 0.15, 0.25);
      // Light pulse
      addKick(buf, sampleRate, barStart, 0.24);
      addKick(buf, sampleRate, barStart + 2 * beat, 0.2);
      addShaker(buf, sampleRate, barStart + beat, 0.055, rng);
      addShaker(buf, sampleRate, barStart + 3 * beat, 0.055, rng);
    }
    applyOnePoleLowpass(buf, sampleRate, 4600);
    applyEdgeFades(buf, sampleRate, 0.06);
    for (let i = 0; i < buf.length; i++) buf[i] = softClip(buf[i]) * 0.82;
    return buf;
  }

  if (synthId === 'upbeat-groove') {
    const duration = 12;
    const buf = new Float32Array(Math.floor(duration * sampleRate));
    const beat = 0.5; // 120 BPM bouncy pop
    const chords = [
      [62, 65, 69, 72], // Dm7
      [67, 71, 74, 77], // G7
      [60, 64, 67, 71], // Cmaj7
      [57, 60, 64, 67], // Am7
      [65, 69, 72, 76], // Fmaj7
      [67, 71, 74, 79], // G
    ];
    for (let bar = 0; bar < chords.length; bar++) {
      const t0 = bar * 4 * beat;
      const ch = chords[bar];
      // Punchy 4-on-the-floor kick
      for (let b = 0; b < 4; b++) {
        addKick(buf, sampleRate, t0 + b * beat, 0.25);
        addShaker(buf, sampleRate, t0 + b * beat + beat * 0.5, 0.06, rng);
      }
      // Syncopated chord stabs
      [0, 0.75, 1.5, 2.5, 3.25].forEach((offset) => {
        ch.forEach((m) => addPluckNote(buf, sampleRate, t0 + offset * beat, 0.28, midiToFreq(m), 0.1, 0.35));
      });
      // Octave bassline
      [0, 1, 2, 2.5, 3].forEach((offset, idx) => {
        const note = ch[0] - 12 + (idx % 2 === 1 ? 12 : 0);
        addPluckNote(buf, sampleRate, t0 + offset * beat, 0.36, midiToFreq(note), 0.2, 0.1);
      });
    }
    applyOnePoleLowpass(buf, sampleRate, 5200);
    applyEdgeFades(buf, sampleRate, 0.05);
    for (let i = 0; i < buf.length; i++) buf[i] = softClip(buf[i]) * 0.8;
    return buf;
  }

  if (synthId === 'lofi-breeze') {
    const duration = 12;
    const buf = new Float32Array(Math.floor(duration * sampleRate));
    const beat = 0.75; // 80 BPM
    // 4 bars (16 beats = 12s): Dm9 - G13 - Cmaj9 - A7alt-ish
    const chords = [
      [50, 53, 57, 60, 64],
      [43, 53, 59, 62, 64],
      [48, 52, 55, 59, 62],
      [45, 52, 55, 60, 62],
    ];
    for (let bar = 0; bar < 4; bar++) {
      const t0 = bar * 4 * beat;
      const chord = chords[bar];
      addPadChord(buf, sampleRate, t0, 4 * beat, chord.map(midiToFreq), 0.28, 0.2);
      addPluckNote(buf, sampleRate, t0, 1.3, midiToFreq(chord[0]), 0.2, 0.06);
      addPluckNote(buf, sampleRate, t0 + 1.5 * beat, 1.1, midiToFreq(chord[2] + 12), 0.14, 0.12);
      addPluckNote(buf, sampleRate, t0 + 2.75 * beat, 1.0, midiToFreq(chord[4] + 12), 0.12, 0.1);
      addKick(buf, sampleRate, t0, 0.26);
      addKick(buf, sampleRate, t0 + 2.5 * beat, 0.19);
      for (let s = 0; s < 8; s++) {
        addShaker(buf, sampleRate, t0 + s * (beat / 2) + (s % 2 === 1 ? 0.02 : 0), s % 2 === 0 ? 0.04 : 0.025, rng);
      }
    }
    // Very subtle warm vinyl hush
    for (let i = 0; i < buf.length; i++) {
      buf[i] += (rng() * 2 - 1) * 0.004;
    }
    applyOnePoleLowpass(buf, sampleRate, 2600);
    applyEdgeFades(buf, sampleRate, 0.08);
    for (let i = 0; i < buf.length; i++) buf[i] = softClip(buf[i]) * 0.84;
    return buf;
  }

  if (synthId === 'calm-horizon') {
    const duration = 12;
    const buf = new Float32Array(Math.floor(duration * sampleRate));
    const chords = [
      [48, 55, 60, 64, 71],
      [45, 52, 57, 60, 67],
      [41, 48, 53, 57, 64],
      [43, 50, 55, 59, 67],
    ];
    for (let i = 0; i < chords.length; i++) {
      addPadChord(buf, sampleRate, i * 3, 3.4, chords[i].map(midiToFreq), 0.3, 0.1);
      addPluckNote(buf, sampleRate, i * 3 + 0.6, 2.2, midiToFreq(chords[i][4] + 12), 0.09, 0.08);
    }
    applyOnePoleLowpass(buf, sampleRate, 2800);
    applyEdgeFades(buf, sampleRate, 0.15);
    for (let i = 0; i < buf.length; i++) buf[i] = softClip(buf[i]) * 0.8;
    return buf;
  }

  if (synthId === 'sfx-pop') {
    const duration = 0.4;
    const buf = new Float32Array(Math.floor(duration * sampleRate));
    let phase = 0;
    for (let i = 0; i < buf.length; i++) {
      const t = i / sampleRate;
      const freq = 260 + 460 * Math.exp(-t * 22);
      phase += (2 * Math.PI * freq) / sampleRate;
      const env = Math.min(1, t / 0.004) * Math.exp(-t * 16);
      buf[i] = Math.sin(phase) * env * 0.68;
    }
    return buf;
  }

  if (synthId === 'sfx-chime') {
    const duration = 1.2;
    const buf = new Float32Array(Math.floor(duration * sampleRate));
    const notes = [72, 76, 79, 84];
    notes.forEach((m, idx) => {
      addPluckNote(buf, sampleRate, idx * 0.08, 0.9, midiToFreq(m), 0.24, 0.18);
    });
    applyEdgeFades(buf, sampleRate, 0.02);
    for (let i = 0; i < buf.length; i++) buf[i] = softClip(buf[i]) * 0.85;
    return buf;
  }

  if (synthId === 'sfx-rise') {
    const duration = 1.1;
    const buf = new Float32Array(Math.floor(duration * sampleRate));
    let phase = 0;
    let phase2 = 0;
    for (let i = 0; i < buf.length; i++) {
      const t = i / sampleRate;
      const p = t / duration;
      const freq = 220 * Math.pow(2, p * 2.2);
      phase += (2 * Math.PI * freq) / sampleRate;
      phase2 += (2 * Math.PI * freq * 1.5) / sampleRate;
      const env = Math.sin(p * Math.PI * 0.85) * (1 - Math.max(0, (p - 0.85) / 0.15));
      buf[i] = (Math.sin(phase) * 0.6 + Math.sin(phase2) * 0.4) * env * 0.52;
    }
    applyEdgeFades(buf, sampleRate, 0.02);
    return buf;
  }

  // Default: sfx-whoosh
  const duration = 0.65;
  const buf = new Float32Array(Math.floor(duration * sampleRate));
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / sampleRate;
    const norm = t / duration;
    const env = Math.sin(Math.PI * norm);
    const cutoff = 280 + 2400 * env * env;
    const alpha = Math.min(0.95, (2 * Math.PI * cutoff) / sampleRate);
    const noise = rng() * 2 - 1;
    y += alpha * (noise - y);
    buf[i] = y * env * 0.65;
  }
  return buf;
}

export function computeWaveformPeaks(samples: Float32Array, buckets = 96): number[] {
  const safeBuckets = Math.max(8, buckets);
  if (samples.length === 0) return Array(safeBuckets).fill(0.1);
  const blockSize = Math.max(1, Math.floor(samples.length / safeBuckets));
  const raw: number[] = [];
  let maxPeak = 0.001;
  for (let b = 0; b < safeBuckets; b++) {
    const start = b * blockSize;
    const end = b === safeBuckets - 1 ? samples.length : Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let i = start; i < end; i++) {
      const v = Math.abs(samples[i]);
      if (v > peak) peak = v;
    }
    raw.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }
  return raw.map((v) => Math.max(0.06, Math.round((v / maxPeak) * 100) / 100));
}

export function encodeWav(samples: Float32Array, sampleRate = SYNTH_SAMPLE_RATE): ArrayBuffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}
