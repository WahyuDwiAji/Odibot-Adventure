import { BlockCommand, LevelDefinition } from '../types/game';
import { UiLanguage } from './settings';

export type BonusObjectiveKind =
  | 'BATTERY_RESERVE'
  | 'USE_SUBROUTINE'
  | 'USE_LOOP'
  | 'DEBUG_CLEAN'
  | 'THREE_STAR_MASTERY';

export interface BonusObjectiveDefinition {
  id: string;
  kind: BonusObjectiveKind;
  minBattery?: number;
  maxSteps?: number;
  titleId: string;
  titleEn: string;
  descriptionId: string;
  descriptionEn: string;
}

export interface BonusEvaluationContext {
  starsEarned: number;
  totalBlocksUsed: number;
  mainBlocks: BlockCommand[];
  f1Blocks: BlockCommand[];
  f2Blocks: BlockCommand[];
  remainingBattery: number | null;
  stepsCount: number;
}

function containsBlockType(blocks: BlockCommand[], types: string[]): boolean {
  for (const b of blocks) {
    if (types.includes(b.type)) return true;
    if (b.children && containsBlockType(b.children, types)) return true;
    if (b.elseChildren && containsBlockType(b.elseChildren, types)) return true;
  }
  return false;
}

export function getLevelBonusObjective(level: LevelDefinition): BonusObjectiveDefinition | null {
  if (level.id.startsWith('custom-') || level.id.startsWith('community-')) {
    return null;
  }

  // Levels with battery constraints: reward finishing with spare energy
  const initBat = level.initialVariables?.baterai;
  if (typeof initBat === 'number' && initBat >= 3) {
    const targetReserve = initBat >= 6 ? 2 : 1;
    return {
      id: `bonus-${level.id}-battery`,
      kind: 'BATTERY_RESERVE',
      minBattery: targetReserve,
      titleId: `Cadangan Daya ≥ ${targetReserve}`,
      titleEn: `Energy Reserve ≥ ${targetReserve}`,
      descriptionId: `Tuntaskan misi dengan sisa baterai minimal ${targetReserve}.`,
      descriptionEn: `Complete the mission with at least ${targetReserve} battery remaining.`,
    };
  }

  // Function-enabled levels: reward true modular subroutine abstraction + 3 stars
  if (level.allowF1) {
    return {
      id: `bonus-${level.id}-subroutine`,
      kind: 'USE_SUBROUTINE',
      titleId: 'Arsitek Modular (F1/F2 + 3★)',
      titleEn: 'Modular Architect (F1/F2 + 3★)',
      descriptionId: 'Manfaatkan fungsi F1/F2 serta raih efisiensi 3★.',
      descriptionEn: 'Use subroutine F1/F2 and achieve 3★ block efficiency.',
    };
  }

  // Debugging forensics challenges
  if (level.isDebuggingChallenge) {
    return {
      id: `bonus-${level.id}-debug`,
      kind: 'DEBUG_CLEAN',
      maxSteps: 40,
      titleId: 'Bedah Kode Tepat (3★)',
      titleEn: 'Surgical Bugfix (3★)',
      descriptionId: 'Perbaiki bug agar lulus dengan efisiensi 3★.',
      descriptionEn: 'Patch the bug cleanly with 3★ efficiency.',
    };
  }

  // Loop-enabled milestone levels
  if (level.allowedCommands.includes('REPEAT') || level.allowedCommands.includes('WHILE_VAR')) {
    return {
      id: `bonus-${level.id}-loop`,
      kind: 'USE_LOOP',
      titleId: 'Master Iterasi (Loop + 3★)',
      titleEn: 'Loop Master (Loop + 3★)',
      descriptionId: 'Gunakan blok perulangan dan selesaikan dengan target 3★.',
      descriptionEn: 'Use a loop block and finish within the 3★ limit.',
    };
  }

  // Boss or mid-to-late basic levels: 3★ precision target
  if (level.levelNumber >= 4) {
    return {
      id: `bonus-${level.id}-mastery`,
      kind: 'THREE_STAR_MASTERY',
      titleId: 'Target Sempurna (3★)',
      titleEn: 'Optimal Route (3★)',
      descriptionId: 'Selesaikan misi sesuai batas balok 3★.',
      descriptionEn: 'Finish within the optimal 3★ block budget.',
    };
  }

  return null;
}

export function evaluateBonusObjective(
  objective: BonusObjectiveDefinition | null,
  ctx: BonusEvaluationContext
): boolean {
  if (!objective) return false;
  switch (objective.kind) {
    case 'BATTERY_RESERVE':
      return (
        ctx.remainingBattery !== null &&
        ctx.remainingBattery >= (objective.minBattery ?? 1)
      );
    case 'USE_SUBROUTINE': {
      const usedCall = containsBlockType(ctx.mainBlocks, ['CALL_F1', 'CALL_F2']);
      const hasBody = ctx.f1Blocks.length > 0 || ctx.f2Blocks.length > 0;
      return usedCall && hasBody && ctx.starsEarned === 3;
    }
    case 'USE_LOOP': {
      const usedLoop =
        containsBlockType(ctx.mainBlocks, ['REPEAT', 'WHILE_VAR']) ||
        containsBlockType(ctx.f1Blocks, ['REPEAT', 'WHILE_VAR']) ||
        containsBlockType(ctx.f2Blocks, ['REPEAT', 'WHILE_VAR']);
      return usedLoop && ctx.starsEarned === 3;
    }
    case 'DEBUG_CLEAN':
      return ctx.starsEarned === 3 && ctx.stepsCount <= (objective.maxSteps ?? 40);
    case 'THREE_STAR_MASTERY':
      return ctx.starsEarned === 3;
    default:
      return false;
  }
}

export function getBonusObjectiveText(
  objective: BonusObjectiveDefinition,
  lang: UiLanguage = 'id'
): { title: string; description: string } {
  return {
    title: lang === 'en' ? objective.titleEn : objective.titleId,
    description: lang === 'en' ? objective.descriptionEn : objective.descriptionId,
  };
}
