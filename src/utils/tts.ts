// Safe browser Web Speech API helper for reading mission instructions & concept explanations aloud

export function isTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {}
}

export function speakText(text: string, lang: 'id' | 'en' = 'id'): void {
  if (!isTtsSupported()) return;
  const clean = text.replace(/\[.*?\]/g, '').trim();
  if (!clean) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(clean);
    utterance.lang = lang === 'en' ? 'en-US' : 'id-ID';
    utterance.rate = 0.96;
    utterance.pitch = 1.04;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) =>
      lang === 'en' ? v.lang.startsWith('en') : v.lang.startsWith('id')
    );
    if (preferred) {
      utterance.voice = preferred;
    }
    window.speechSynthesis.speak(utterance);
  } catch {}
}
