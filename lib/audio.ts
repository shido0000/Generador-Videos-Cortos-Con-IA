import {
  FPS,
  LEAD_IN_PAD_SEC,
  SceneSpec,
  computeFramesForScene,
  computeTimings,
} from './types';

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Mirrors 1_voz_43d0f4de.py: trims leading/trailing silence where |x| <= 0.008,
 * keeping a small natural breath before and after the speech.
 */
export function trimSilencePCM(
  samples: Float32Array,
  sampleRate: number
): Float32Array {
  const threshold = 0.008;
  let first = -1;
  let last = -1;
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) > threshold) {
      first = i;
      break;
    }
  }
  if (first === -1) return samples;
  for (let i = samples.length - 1; i >= first; i--) {
    if (Math.abs(samples[i]) > threshold) {
      last = i;
      break;
    }
  }
  const prePad = Math.round(sampleRate * 0.025); // ~600 samples at 24kHz
  const postPad = Math.round(sampleRate * 0.075); // ~1800 samples at 24kHz
  const start = Math.max(0, first - prePad);
  const end = Math.min(samples.length, last + postPad);
  return samples.slice(start, end);
}

/**
 * Encodes mono Float32 PCM samples into a complete 16-bit RIFF/WAV Blob.
 */
export function encodeWavBlob(
  samples: Float32Array,
  sampleRate: number
): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

let sharedAudioCtx: AudioContext | null = null;
export function getAudioContext(): AudioContext {
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export interface DecodedSceneAudio {
  samples: Float32Array;
  sampleRate: number;
  speechDuration: number;
  frames: number;
}

/**
 * Decodes a base64 WAV returned by /api/generate-voice, trims silence,
 * and calculates exact speech duration & frame count at 30 FPS.
 */
export async function decodeAndTrimSceneWav(
  audioBase64: string,
  kind: SceneSpec['kind'],
  fps = FPS
): Promise<DecodedSceneAudio> {
  const ctx = getAudioContext();
  const ab = base64ToArrayBuffer(audioBase64);
  const decoded = await ctx.decodeAudioData(ab.slice(0));
  const mono = decoded.getChannelData(0);
  const trimmed = trimSilencePCM(mono, decoded.sampleRate);
  const speechDuration = Math.max(0.4, trimmed.length / decoded.sampleRate);
  const frames = computeFramesForScene(speechDuration, kind, fps);
  return {
    samples: trimmed,
    sampleRate: decoded.sampleRate,
    speechDuration,
    frames,
  };
}

/**
 * Builds one continuous normalized AudioBuffer containing every scene's trimmed
 * narration padded to its exact frame boundary (just like `a.wav` in 1_voz.py),
 * plus optional subtle soft whoosh chimes on iris transitions.
 */
export async function buildMasterAudioBuffer(
  scenes: SceneSpec[],
  options: { fps?: number; includeSfx?: boolean } = {}
): Promise<{
  buffer: AudioBuffer;
  pcm: Float32Array;
  sampleRate: number;
  hasAnyVoice: boolean;
}> {
  const fps = options.fps ?? FPS;
  const includeSfx = options.includeSfx ?? false;
  const sampleRate = 24000;
  const { timings, totalFrames } = computeTimings(scenes, fps);
  const totalSamples = Math.max(1, Math.round((totalFrames / fps) * sampleRate));
  const pcm = new Float32Array(totalSamples);
  const ctx = getAudioContext();
  let hasAnyVoice = false;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const timing = timings[i];
    if (!scene.audioBase64) continue;

    try {
      const ab = base64ToArrayBuffer(scene.audioBase64);
      const decoded = await ctx.decodeAudioData(ab.slice(0));
      const raw = decoded.getChannelData(0);
      const trimmed = trimSilencePCM(raw, decoded.sampleRate);
      const leadOffset = Math.round(LEAD_IN_PAD_SEC * sampleRate);
      const sceneStartSample = Math.round((timing.startFrame / fps) * sampleRate);
      const sceneEndSample = Math.round((timing.endFrame / fps) * sampleRate);
      const ratio = decoded.sampleRate / sampleRate;
      const maxLen = Math.max(0, sceneEndSample - sceneStartSample - leadOffset);
      const outLen = Math.min(maxLen, Math.floor(trimmed.length / ratio));

      for (let k = 0; k < outLen; k++) {
        const srcIdx = k * ratio;
        const i0 = Math.floor(srcIdx);
        const i1 = Math.min(trimmed.length - 1, i0 + 1);
        const frac = srcIdx - i0;
        const val = trimmed[i0] * (1 - frac) + trimmed[i1] * frac;
        const dst = sceneStartSample + leadOffset + k;
        if (dst >= 0 && dst < totalSamples) {
          pcm[dst] += val;
        }
      }
      hasAnyVoice = true;
    } catch {
      // Skip corrupt clip cleanly without breaking export
    }
  }

  // Optional soft synthetic whoosh/pop on iris wipe transitions
  if (includeSfx) {
    for (let i = 1; i < scenes.length; i++) {
      if (scenes[i].kind === 'outro_cta') continue;
      const startSample = Math.round((timings[i].startFrame / fps) * sampleRate);
      const durSamples = Math.round(0.28 * sampleRate);
      for (let k = 0; k < durSamples; k++) {
        const idx = startSample + k;
        if (idx >= totalSamples) break;
        const u = k / durSamples;
        const env = Math.sin(u * Math.PI) * Math.exp(-u * 2.5);
        const freq = 340 + 480 * u;
        const tone = Math.sin(2 * Math.PI * freq * (k / sampleRate)) * 0.045 * env;
        pcm[idx] += tone;
      }
    }
  }

  // Gentle soft limiter / loudness normalization (similar to loudnorm)
  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    const abs = Math.abs(pcm[i]);
    if (abs > peak) peak = abs;
  }
  if (peak > 0.01) {
    const targetPeak = 0.89; // ~ -1.0 dBFS headroom
    const gain = peak > targetPeak ? targetPeak / peak : Math.min(1.6, targetPeak / peak);
    for (let i = 0; i < totalSamples; i++) {
      pcm[i] = Math.max(-0.98, Math.min(0.98, pcm[i] * gain));
    }
  }

  const audioBuffer = ctx.createBuffer(1, totalSamples, sampleRate);
  audioBuffer.copyToChannel(pcm, 0);

  return { buffer: audioBuffer, pcm, sampleRate, hasAnyVoice };
}
