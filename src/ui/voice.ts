import { ROLES } from '../game/roles';
import type { RoleId } from '../game/types';
import { soundEnabled } from './audio';

let voices: SpeechSynthesisVoice[] = [];

function supported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function loadVoices(): void {
  if (!supported()) return;
  voices = window.speechSynthesis.getVoices();
}

if (supported()) {
  loadVoices();
  window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (voices.length === 0) loadVoices();
  const russian = voices.filter((voice) => voice.lang.toLowerCase().startsWith('ru'));
  return (
    russian.find((voice) => /male|yuri|dmitri|pavel|maxim/i.test(voice.name)) ??
    russian[0] ??
    null
  );
}

export function speechAvailable(): boolean {
  return supported();
}

export function stopRoleVoice(): void {
  if (!supported()) return;
  window.speechSynthesis.cancel();
}

export function speakRole(role: RoleId, force = false): boolean {
  if (!supported()) return false;
  if (!force && !soundEnabled()) return false;
  const def = ROLES[role];
  window.speechSynthesis.cancel();
  const text = `Мафия, тысяча девятьсот сорок семь. Ваша роль — ${def.name}. ${def.voice}`;
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = 'ru-RU';
  utterance.rate = 0.92;
  utterance.pitch = 0.78;
  utterance.volume = 1;
  window.speechSynthesis.speak(utterance);
  return true;
}
