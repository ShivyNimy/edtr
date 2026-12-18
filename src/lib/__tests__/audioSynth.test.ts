import { describe, expect, it } from 'vitest';
import { STARTER_AUDIO } from '@/constants/starterMedia';
import {
  computeWaveformPeaks,
  encodeWav,
  SYNTH_SAMPLE_RATE,
  synthesizeAudioSamples,
} from '@/lib/audioSynth';

describe('audio synthesizer & WAV encoder', () => {
  it('synthesizes audible, non-clipping PCM for every starter audio track', () => {
    for (const def of STARTER_AUDIO) {
      const samples = synthesizeAudioSamples(def.id, SYNTH_SAMPLE_RATE);
      expect(samples.length).toBeGreaterThan(0);
      let maxAbs = 0;
      let allFinite = true;
      for (let i = 0; i < samples.length; i++) {
        const v = Math.abs(samples[i]);
        if (!Number.isFinite(v)) allFinite = false;
        if (v > maxAbs) maxAbs = v;
      }
      expect(allFinite).toBe(true);
      expect(maxAbs).toBeGreaterThan(0.1);
      expect(maxAbs).toBeLessThanOrEqual(1.0);
    }
  });

  it('encodes a valid 16-bit mono RIFF/WAVE header', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const wav = encodeWav(samples, 22050);
    expect(wav.byteLength).toBe(44 + samples.length * 2);
    const bytes = new Uint8Array(wav);
    const ascii = (start: number, len: number) => String.fromCharCode(...bytes.slice(start, start + len));
    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(ascii(36, 4)).toBe('data');

    const view = new DataView(wav);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(22050);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
  });

  it('computes normalized waveform peaks in [0.06, 1]', () => {
    const samples = new Float32Array(200);
    samples[50] = 0.8;
    const peaks = computeWaveformPeaks(samples, 20);
    expect(peaks).toHaveLength(20);
    expect(Math.max(...peaks)).toBe(1);
    expect(Math.min(...peaks)).toBeGreaterThanOrEqual(0.06);
  });
});
