import { UserProgress } from '../types/game';

export interface PeerChallengePayload {
  levelId: string;
  challengerName: string;
  targetBlocks: number;
  targetStars: number;
  createdAt: number;
}

const CHALLENGE_PREFIX = 'ODICHAL1:';

export function encodePeerChallenge(payload: PeerChallengePayload): string {
  const safeName = (payload.challengerName || 'Penjelajah').trim().slice(0, 28) || 'Penjelajah';
  const compact = {
    l: payload.levelId,
    n: safeName,
    b: Math.max(1, Math.min(999, Math.round(payload.targetBlocks))),
    s: Math.max(1, Math.min(3, Math.round(payload.targetStars))),
    t: payload.createdAt || Date.now(),
  };
  const json = JSON.stringify(compact);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return `${CHALLENGE_PREFIX}${b64}`;
}

export function decodePeerChallenge(rawInput: string): PeerChallengePayload | null {
  try {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    let code = trimmed;
    if (trimmed.includes('challenge=')) {
      const idx = trimmed.indexOf('challenge=');
      const after = trimmed.slice(idx + 'challenge='.length).split('&')[0].split('#')[0];
      code = decodeURIComponent(after);
    }

    const rawB64 = code.startsWith(CHALLENGE_PREFIX)
      ? code.slice(CHALLENGE_PREFIX.length)
      : code;
    const json = decodeURIComponent(escape(atob(rawB64)));
    const parsed = JSON.parse(json) as {
      l?: unknown;
      n?: unknown;
      b?: unknown;
      s?: unknown;
      t?: unknown;
    };
    if (
      !parsed ||
      typeof parsed.l !== 'string' ||
      !parsed.l.trim() ||
      typeof parsed.b !== 'number'
    ) {
      return null;
    }

    return {
      levelId: parsed.l.trim(),
      challengerName:
        typeof parsed.n === 'string' && parsed.n.trim() ? parsed.n.trim().slice(0, 28) : 'Teman',
      targetBlocks: Math.max(1, Math.min(999, Math.round(parsed.b))),
      targetStars:
        typeof parsed.s === 'number' ? Math.max(1, Math.min(3, Math.round(parsed.s))) : 3,
      createdAt: typeof parsed.t === 'number' ? parsed.t : Date.now(),
    };
  } catch {
    return null;
  }
}

export function buildChallengeShareUrl(payload: PeerChallengePayload): string {
  const code = encodePeerChallenge(payload);
  if (typeof window === 'undefined') return `?challenge=${encodeURIComponent(code)}`;
  const url = new URL(window.location.href);
  url.searchParams.set('challenge', code);
  return url.toString();
}

export function getChallengeFromCurrentUrl(): PeerChallengePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('challenge');
    if (!raw) return null;
    return decodePeerChallenge(raw);
  } catch {
    return null;
  }
}

export function getChallengerDisplayName(progress: UserProgress): string {
  return (
    progress.userProfile?.displayName?.trim() ||
    'Penjelajah Odibot'
  );
}
