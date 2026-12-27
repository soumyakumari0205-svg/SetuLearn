import type { SupportedLanguage } from '../db/schema';

export type SpeakResult = 'spoken' | 'no-voice' | 'muted' | 'unsupported';

const LANG_PREFIX: Record<SupportedLanguage, string> = {
  en: 'en',
  hi: 'hi',
  kn: 'kn',
};

export function hasSpeechSupport(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function findVoiceForLanguage(lang: SupportedLanguage): SpeechSynthesisVoice | null {
  if (!hasSpeechSupport()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const prefix = LANG_PREFIX[lang];
  const exactIndian = voices.find(
    (v) => v.lang.toLowerCase() === `${prefix}-in`,
  );
  if (exactIndian) return exactIndian;

  const localPrefix = voices.find(
    (v) => v.lang.toLowerCase().startsWith(prefix) && v.localService,
  );
  if (localPrefix) return localPrefix;

  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ?? null;
}

export function isOfflineVoiceAvailable(lang: SupportedLanguage): boolean {
  return findVoiceForLanguage(lang) !== null;
}

export function stopSpeech(): void {
  if (hasSpeechSupport()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(
  text: string,
  options: { lang: SupportedLanguage; rate: number; soundOn: boolean },
  onDone?: () => void,
): SpeakResult {
  if (!options.soundOn) {
    onDone?.();
    return 'muted';
  }
  if (!hasSpeechSupport()) {
    onDone?.();
    return 'unsupported';
  }

  const voice = findVoiceForLanguage(options.lang);
  if (!voice) {
    onDone?.();
    return 'no-voice';
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = Math.min(1.4, Math.max(0.5, options.rate));
  utterance.onend = () => onDone?.();
  utterance.onerror = () => onDone?.();
  window.speechSynthesis.speak(utterance);
  return 'spoken';
}
