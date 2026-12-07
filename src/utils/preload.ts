// Centralized lazy chunk loaders with retry resilience and safe idle prefetching
// Ensures initial TitleScreen stays lightweight while menu clicks recover cleanly from transient fetch errors.

async function retryDynamicImport<T>(loader: () => Promise<T>, retries = 2): Promise<T> {
  try {
    return await loader();
  } catch (err) {
    if (retries > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      return retryDynamicImport(loader, retries - 1);
    }
    throw err;
  }
}

export function safePrefetch(loader: () => Promise<unknown>): void {
  void loader().catch(() => {});
}

export const loadGameSession = () =>
  retryDynamicImport(() =>
    import('../components/GameSession').then((m) => ({ default: m.GameSession }))
  );
export const loadVictoryModal = () =>
  retryDynamicImport(() =>
    import('../components/VictoryModal').then((m) => ({ default: m.VictoryModal }))
  );
export const loadLevelSelectModal = () =>
  retryDynamicImport(() =>
    import('../components/LevelSelectModal').then((m) => ({ default: m.LevelSelectModal }))
  );
export const loadHintModal = () =>
  retryDynamicImport(() =>
    import('../components/HintModal').then((m) => ({ default: m.HintModal }))
  );
export const loadSandboxEditor = () =>
  retryDynamicImport(() =>
    import('../components/SandboxEditor').then((m) => ({ default: m.SandboxEditor }))
  );
export const loadConceptModal = () =>
  retryDynamicImport(() =>
    import('../components/ConceptModal').then((m) => ({ default: m.ConceptModal }))
  );
export const loadGoogleCloudSyncModal = () =>
  retryDynamicImport(() =>
    import('../components/GoogleCloudSyncModal').then((m) => ({
      default: m.GoogleCloudSyncModal,
    }))
  );
export const loadSkinSelectorModal = () =>
  retryDynamicImport(() =>
    import('../components/SkinSelectorModal').then((m) => ({
      default: m.SkinSelectorModal,
    }))
  );
export const loadGuideModal = () =>
  retryDynamicImport(() =>
    import('../components/GuideModal').then((m) => ({ default: m.GuideModal }))
  );
export const loadLeaderboardModal = () =>
  retryDynamicImport(() =>
    import('../components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
  );
export const loadInteractiveCodingTutorialModal = () =>
  retryDynamicImport(() =>
    import('../components/InteractiveCodingTutorialModal').then((m) => ({
      default: m.InteractiveCodingTutorialModal,
    }))
  );
export const loadCurriculumModal = () =>
  retryDynamicImport(() =>
    import('../components/CurriculumModal').then((m) => ({ default: m.CurriculumModal }))
  );
export const loadSettingsModal = () =>
  retryDynamicImport(() =>
    import('../components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
  );
export const loadAiLabModal = () =>
  retryDynamicImport(() =>
    import('../components/AiLabModal').then((m) => ({ default: m.AiLabModal }))
  );
export const loadConceptQuizModal = () =>
  retryDynamicImport(() =>
    import('../components/ConceptQuizModal').then((m) => ({ default: m.ConceptQuizModal }))
  );
export const loadLiveQuizModal = () =>
  retryDynamicImport(() =>
    import('../components/LiveQuizModal').then((m) => ({ default: m.LiveQuizModal }))
  );
export const loadMissionBriefingModal = () =>
  retryDynamicImport(() =>
    import('../components/MissionBriefingModal').then((m) => ({
      default: m.MissionBriefingModal,
    }))
  );
export const loadCertificateModal = () =>
  retryDynamicImport(() =>
    import('../components/CertificateModal').then((m) => ({ default: m.CertificateModal }))
  );
export const loadChallengeModal = () =>
  retryDynamicImport(() =>
    import('../components/ChallengeModal').then((m) => ({ default: m.ChallengeModal }))
  );

let idlePrefetchStarted = false;
let playingPrefetchStarted = false;

const scheduleIdle = (cb: () => void, delayMs: number) => {
  if (typeof window === 'undefined') return;
  const win = window as unknown as {
    requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number;
  };
  const runWhenIdle = () => {
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(cb, { timeout: 2000 });
    } else {
      window.setTimeout(cb, 250);
    }
  };
  window.setTimeout(runWhenIdle, delayMs);
};

/**
 * Quietly prefetch ONLY GameSession after initial paint & user-idle gap.
 * Secondary modals prefetch instantaneously on hover/touch via TitleScreen buttons.
 */
export function prefetchIdleChunks() {
  if (idlePrefetchStarted) return;
  idlePrefetchStarted = true;

  const start = () => {
    scheduleIdle(() => {
      safePrefetch(loadGameSession);
    }, 1200);
  };

  if (typeof document !== 'undefined' && document.readyState !== 'complete') {
    window.addEventListener('load', start, { once: true });
  } else {
    start();
  }
}

/**
 * Prefetch core in-game modals gently once the user is inside a mission.
 */
export function prefetchPlayingModals() {
  if (playingPrefetchStarted) return;
  playingPrefetchStarted = true;

  scheduleIdle(() => {
    safePrefetch(loadVictoryModal);
    safePrefetch(loadHintModal);
  }, 1400);
}
