import type { IEPWord, SupportedLanguage } from '../db/schema';
import { speakText, stopSpeech } from './speech';

export const TARGET_SAMPLE_RATE = 16000;
const FFT_SIZE = 512;
const NUM_MEL_FILTERS = 20;
const NUM_MFCC = 12;
const MAX_FEATURE_FRAMES = 80;

export interface TrimResult {
  samples: Float32Array;
  durationMs: number;
  trimmedStartMs: number;
  trimmedEndMs: number;
  peakRms: number;
}

/**
 * Trim leading and trailing silence using frame RMS energy with safe padding.
 */
export function trimSilence(
  samples: Float32Array,
  sampleRate: number,
  options?: {
    frameMs?: number;
    padMs?: number;
    relThreshold?: number;
    minRms?: number;
  },
): TrimResult {
  if (samples.length === 0 || sampleRate <= 0) {
    return {
      samples: new Float32Array(0),
      durationMs: 0,
      trimmedStartMs: 0,
      trimmedEndMs: 0,
      peakRms: 0,
    };
  }

  const frameSize = Math.max(1, Math.round((sampleRate * (options?.frameMs ?? 20)) / 1000));
  const padSamples = Math.round((sampleRate * (options?.padMs ?? 70)) / 1000);
  const relThreshold = options?.relThreshold ?? 0.14;
  const minRms = options?.minRms ?? 0.012;

  const frameRms: number[] = [];
  let peakRms = 0;

  for (let start = 0; start < samples.length; start += frameSize) {
    const end = Math.min(samples.length, start + frameSize);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      sumSq += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    frameRms.push(rms);
    if (rms > peakRms) peakRms = rms;
  }

  const threshold = Math.max(minRms, peakRms * relThreshold);
  let firstActive = -1;
  let lastActive = -1;

  for (let i = 0; i < frameRms.length; i++) {
    if (frameRms[i] >= threshold) {
      if (firstActive === -1) firstActive = i;
      lastActive = i;
    }
  }

  // If recording is extremely quiet, keep original clipped to safe range
  if (firstActive === -1 || lastActive === -1) {
    return {
      samples: samples.slice(),
      durationMs: Math.round((samples.length / sampleRate) * 1000),
      trimmedStartMs: 0,
      trimmedEndMs: 0,
      peakRms,
    };
  }

  const startSample = Math.max(0, firstActive * frameSize - padSamples);
  const endSample = Math.min(samples.length, (lastActive + 1) * frameSize + padSamples);
  const trimmed = samples.slice(startSample, endSample);

  return {
    samples: trimmed,
    durationMs: Math.round((trimmed.length / sampleRate) * 1000),
    trimmedStartMs: Math.round((startSample / sampleRate) * 1000),
    trimmedEndMs: Math.round(((samples.length - endSample) / sampleRate) * 1000),
    peakRms,
  };
}

/**
 * Simple linear resampler to normalize audio to 16 kHz mono.
 */
export function resampleLinear(
  samples: Float32Array,
  fromRate: number,
  toRate: number,
): Float32Array {
  if (fromRate === toRate || samples.length === 0) return samples;
  const ratio = fromRate / toRate;
  const newLength = Math.max(1, Math.round(samples.length / ratio));
  const output = new Float32Array(newLength);

  for (let i = 0; i < newLength; i++) {
    const srcIdx = i * ratio;
    const low = Math.floor(srcIdx);
    const high = Math.min(samples.length - 1, low + 1);
    const frac = srcIdx - low;
    output[i] = samples[low] * (1 - frac) + samples[high] * frac;
  }

  return output;
}

function hzToMel(hz: number): number {
  return 2595 * Math.log10(1 + hz / 700);
}

function melToHz(mel: number): number {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}

/**
 * In-place radix-2 Cooley-Tukey FFT. Arrays must have length equal to a power of 2.
 */
function fftInPlace(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = real[i];
      const ti = imag[i];
      real[i] = real[j];
      imag[i] = imag[j];
      real[j] = tr;
      imag[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = (-2 * Math.PI) / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const angle = step * k;
        const wr = Math.cos(angle);
        const wi = Math.sin(angle);
        const evenIdx = i + k;
        const oddIdx = i + k + half;
        const tr = wr * real[oddIdx] - wi * imag[oddIdx];
        const ti = wr * imag[oddIdx] + wi * real[oddIdx];
        real[oddIdx] = real[evenIdx] - tr;
        imag[oddIdx] = imag[evenIdx] - ti;
        real[evenIdx] += tr;
        imag[evenIdx] += ti;
      }
    }
  }
}

let cachedMelBank: number[][] | null = null;
let cachedMelRate = 0;

function getMelFilterBank(sampleRate: number): number[][] {
  if (cachedMelBank && cachedMelRate === sampleRate) return cachedMelBank;

  const minMel = hzToMel(80);
  const maxMel = hzToMel(Math.min(7600, sampleRate / 2));
  const melPoints: number[] = [];
  for (let i = 0; i < NUM_MEL_FILTERS + 2; i++) {
    melPoints.push(minMel + ((maxMel - minMel) * i) / (NUM_MEL_FILTERS + 1));
  }

  const binPoints = melPoints.map((m) =>
    Math.min(
      FFT_SIZE / 2,
      Math.floor(((FFT_SIZE + 1) * melToHz(m)) / sampleRate),
    ),
  );

  const bank: number[][] = [];
  for (let m = 1; m <= NUM_MEL_FILTERS; m++) {
    const filter = new Array<number>(FFT_SIZE / 2 + 1).fill(0);
    const left = binPoints[m - 1];
    const center = binPoints[m];
    const right = binPoints[m + 1];

    for (let k = left; k < center; k++) {
      filter[k] = center > left ? (k - left) / (center - left) : 0;
    }
    for (let k = center; k <= right; k++) {
      filter[k] = right > center ? (right - k) / (right - center) : 0;
    }
    bank.push(filter);
  }

  cachedMelBank = bank;
  cachedMelRate = sampleRate;
  return bank;
}

/**
 * Extract compact normalized MFCC + log-energy feature frames from mono PCM.
 * Downsampled to at most MAX_FEATURE_FRAMES for fast on-device DTW matching.
 */
export function extractAcousticFeatures(
  rawSamples: Float32Array,
  sampleRate: number,
): number[][] {
  if (rawSamples.length < 160 || sampleRate <= 0) return [];

  const pcm =
    sampleRate === TARGET_SAMPLE_RATE
      ? rawSamples
      : resampleLinear(rawSamples, sampleRate, TARGET_SAMPLE_RATE);

  // Pre-emphasis filter
  const emphasized = new Float32Array(pcm.length);
  emphasized[0] = pcm[0];
  for (let i = 1; i < pcm.length; i++) {
    emphasized[i] = pcm[i] - 0.97 * pcm[i - 1];
  }

  const frameLen = 400; // 25ms @ 16kHz
  const hopLen = 160; // 10ms @ 16kHz
  const melBank = getMelFilterBank(TARGET_SAMPLE_RATE);

  const hamming = new Float64Array(frameLen);
  for (let i = 0; i < frameLen; i++) {
    hamming[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (frameLen - 1));
  }

  const rawFrames: number[][] = [];
  const real = new Float64Array(FFT_SIZE);
  const imag = new Float64Array(FFT_SIZE);
  const power = new Float64Array(FFT_SIZE / 2 + 1);

  for (let start = 0; start + frameLen <= emphasized.length; start += hopLen) {
    real.fill(0);
    imag.fill(0);
    let energySum = 0;

    for (let i = 0; i < frameLen; i++) {
      const s = emphasized[start + i];
      energySum += s * s;
      real[i] = s * hamming[i];
    }

    fftInPlace(real, imag);

    for (let k = 0; k <= FFT_SIZE / 2; k++) {
      power[k] = (real[k] * real[k] + imag[k] * imag[k]) / FFT_SIZE;
    }

    const logMel = new Array<number>(NUM_MEL_FILTERS);
    for (let m = 0; m < NUM_MEL_FILTERS; m++) {
      let sum = 0;
      const filter = melBank[m];
      for (let k = 0; k <= FFT_SIZE / 2; k++) {
        if (filter[k] > 0) sum += power[k] * filter[k];
      }
      logMel[m] = Math.log(Math.max(sum, 1e-10));
    }

    // DCT-II -> 12 MFCCs (skip c0, append normalized log energy separately)
    const mfcc = new Array<number>(NUM_MFCC + 1);
    const scale = Math.sqrt(2 / NUM_MEL_FILTERS);
    for (let c = 1; c <= NUM_MFCC; c++) {
      let acc = 0;
      for (let m = 0; m < NUM_MEL_FILTERS; m++) {
        acc += logMel[m] * Math.cos((Math.PI * c * (m + 0.5)) / NUM_MEL_FILTERS);
      }
      mfcc[c - 1] = acc * scale;
    }
    mfcc[NUM_MFCC] = Math.log(Math.max(energySum / frameLen, 1e-10));
    rawFrames.push(mfcc);
  }

  if (rawFrames.length === 0) return [];

  // Downsample uniformly if utterance is long
  let frames = rawFrames;
  if (rawFrames.length > MAX_FEATURE_FRAMES) {
    frames = [];
    for (let i = 0; i < MAX_FEATURE_FRAMES; i++) {
      const idx = Math.floor((i * (rawFrames.length - 1)) / (MAX_FEATURE_FRAMES - 1));
      frames.push(rawFrames[idx]);
    }
  }

  // Mild utterance normalization:
  // - Keep spectral shape (MFCC c1..c12) intact across short 1-syllable words
  //   so formant/pitch differences between "neeru" and "bus" are never erased.
  // - Center log-energy (last dimension) so microphone loudness doesn't dominate.
  const dim = NUM_MFCC + 1;
  let energyMean = 0;
  for (const f of frames) {
    energyMean += f[NUM_MFCC];
  }
  energyMean /= frames.length;

  // Compute global frame-energy std for gentle loudness scaling
  let energyVar = 0;
  for (const f of frames) {
    const diff = f[NUM_MFCC] - energyMean;
    energyVar += diff * diff;
  }
  const energyScale = Math.max(Math.sqrt(energyVar / frames.length), 1.5);

  // Typical MFCC magnitude scale factor so DTW distances stay well-calibrated
  const mfccScale = 4.0;

  return frames.map((f) => {
    const out = new Array<number>(dim);
    for (let d = 0; d < NUM_MFCC; d++) {
      out[d] = Math.round((f[d] / mfccScale) * 1000) / 1000;
    }
    out[NUM_MFCC] = Math.round(((f[NUM_MFCC] - energyMean) / energyScale) * 1000) / 1000;
    return out;
  });
}

/**
 * Mix AudioBuffer channels to mono Float32Array.
 */
function audioBufferToMono(buffer: AudioBuffer): Float32Array {
  if (buffer.numberOfChannels === 1) {
    return buffer.getChannelData(0).slice();
  }
  const len = buffer.length;
  const mono = new Float32Array(len);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < len; i++) {
      mono[i] += ch[i] / buffer.numberOfChannels;
    }
  }
  return mono;
}

/**
 * Decode an audio Blob (webm/ogg/mp4/wav) in the browser, trim silence, and extract MFCC frames.
 */
export async function decodeAudioBlobToFeatures(blob: Blob): Promise<{
  features: number[][];
  trimmedDurationMs: number;
  peakRms: number;
}> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported on this browser.');
  }

  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const mono = audioBufferToMono(audioBuffer);
    const trimmed = trimSilence(mono, audioBuffer.sampleRate);
    const features = extractAcousticFeatures(trimmed.samples, audioBuffer.sampleRate);
    return {
      features,
      trimmedDurationMs: trimmed.durationMs,
      peakRms: trimmed.peakRms,
    };
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export interface ActiveRecordingSession {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

export function isMicRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

/**
 * Start a browser microphone recording with live RMS level callback for visual feedback.
 */
export async function startMicRecording(
  onLevel?: (level01: number) => void,
): Promise<ActiveRecordingSession> {
  if (!isMicRecordingSupported()) {
    throw new Error('Microphone recording is not available in this browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const mimeType = pickSupportedMimeType();
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let rafId: number | null = null;
  let audioCtx: AudioContext | null = null;

  const cleanupMedia = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    onLevel?.(0);
    if (audioCtx) {
      audioCtx.close().catch(() => undefined);
      audioCtx = null;
    }
    stream.getTracks().forEach((t) => t.stop());
  };

  if (onLevel) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / data.length);
          onLevel(Math.min(1, rms * 3.5));
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      }
    } catch {
      // Visual level meter is optional; recording still proceeds.
    }
  }

  recorder.start(100);

  return {
    stop: () =>
      new Promise<Blob>((resolve, reject) => {
        if (recorder.state === 'inactive') {
          cleanupMedia();
          resolve(new Blob(chunks, { type: mimeType || 'audio/webm' }));
          return;
        }
        recorder.onstop = () => {
          const blob = new Blob(chunks, {
            type: recorder.mimeType || mimeType || 'audio/webm',
          });
          cleanupMedia();
          resolve(blob);
        };
        recorder.onerror = () => {
          cleanupMedia();
          reject(new Error('Recording failed. Please try again.'));
        };
        recorder.stop();
      }),
    cancel: () => {
      if (recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      cleanupMedia();
    },
  };
}

let activeAudioEl: HTMLAudioElement | null = null;

export function stopAllAudio(): void {
  stopSpeech();
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl = null;
  }
}

/**
 * Play a locally stored audio Blob with optional playback rate control.
 */
export function playAudioBlob(
  blob: Blob,
  options?: { rate?: number; onDone?: () => void },
): () => void {
  stopAllAudio();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.playbackRate = Math.min(1.4, Math.max(0.5, options?.rate ?? 1));
  activeAudioEl = audio;

  const cleanup = () => {
    URL.revokeObjectURL(url);
    if (activeAudioEl === audio) activeAudioEl = null;
  };

  audio.onended = () => {
    cleanup();
    options?.onDone?.();
  };
  audio.onerror = () => {
    cleanup();
    options?.onDone?.();
  };
  audio.play().catch(() => {
    cleanup();
    options?.onDone?.();
  });

  return () => {
    audio.pause();
    cleanup();
  };
}

/**
 * App's voice rule from the product plan:
 * Teacher's familiar recording FIRST; Indian-language text-to-speech SECOND.
 */
export function playWordPrompt(
  word: IEPWord,
  options: {
    lang: SupportedLanguage;
    rate: number;
    soundOn: boolean;
    customText?: string;
    preferTTS?: boolean;
  },
  onDone?: () => void,
): 'teacher-audio' | 'tts' | 'no-voice' | 'muted' {
  if (!options.soundOn) {
    onDone?.();
    return 'muted';
  }

  if (word.teacherVoiceBlob && !options.preferTTS) {
    playAudioBlob(word.teacherVoiceBlob, { rate: options.rate, onDone });
    return 'teacher-audio';
  }

  const textToSpeak =
    options.customText || word.homeWord || word.translations[options.lang] || word.word;
  const result = speakText(
    textToSpeak,
    {
      lang: options.lang,
      rate: options.rate,
      soundOn: options.soundOn,
    },
    onDone,
  );
  if (result === 'spoken') return 'tts';
  return 'no-voice';
}
