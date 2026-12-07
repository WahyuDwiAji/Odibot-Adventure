import { UiLanguage } from './settings';

export interface SectorBiomePalette {
  id: string;
  labelId: string;
  labelEn: string;
  bgClassic: string;
  bgNeon: string;
  primaryGlowRgba: string;
  secondaryGlowRgba: string;
  particleColors: [string, string, string];
  pathTopClassic: string;
  pathTopNeon: string;
  pathStrokeClassic: string;
  pathStrokeNeon: string;
  elevatedTopClassic: string;
  elevatedTopNeon: string;
  elevatedStrokeClassic: string;
  elevatedStrokeNeon: string;
  wallLeftNeon: string;
  wallRightNeon: string;
  wallLeftStrokeNeon: string;
  wallRightStrokeNeon: string;
  accentHex: string;
}

const BIOMES: Record<string, SectorBiomePalette> = {
  'zone-1': {
    id: 'zone-1',
    labelId: 'Padang Sirkuit Zamrud',
    labelEn: 'Emerald Circuit Meadow',
    bgClassic: '#0E3A6E',
    bgNeon: '#071430',
    primaryGlowRgba: 'rgba(16, 185, 129, 0.24)',
    secondaryGlowRgba: 'rgba(56, 189, 248, 0.16)',
    particleColors: ['rgba(52, 211, 153, 0.72)', 'rgba(125, 211, 252, 0.6)', 'rgba(254, 240, 138, 0.52)'],
    pathTopClassic: '#16A34A',
    pathTopNeon: '#0F766E',
    pathStrokeClassic: '#4ADE80',
    pathStrokeNeon: 'rgba(45, 212, 191, 0.72)',
    elevatedTopClassic: '#22C55E',
    elevatedTopNeon: '#14B8A6',
    elevatedStrokeClassic: '#86EFAC',
    elevatedStrokeNeon: 'rgba(94, 234, 212, 0.85)',
    wallLeftNeon: '#7C2D12',
    wallRightNeon: '#9A3412',
    wallLeftStrokeNeon: 'rgba(251, 146, 60, 0.45)',
    wallRightStrokeNeon: 'rgba(253, 186, 116, 0.5)',
    accentHex: '#34D399',
  },
  'zone-2': {
    id: 'zone-2',
    labelId: 'Tempa Energi Koral',
    labelEn: 'Solar Coral Foundry',
    bgClassic: '#3B182E',
    bgNeon: '#1B0B1E',
    primaryGlowRgba: 'rgba(249, 115, 22, 0.25)',
    secondaryGlowRgba: 'rgba(244, 63, 94, 0.15)',
    particleColors: ['rgba(251, 146, 60, 0.72)', 'rgba(253, 224, 71, 0.55)', 'rgba(251, 113, 133, 0.48)'],
    pathTopClassic: '#C2410C',
    pathTopNeon: '#9A3412',
    pathStrokeClassic: '#FB923C',
    pathStrokeNeon: 'rgba(251, 146, 60, 0.75)',
    elevatedTopClassic: '#EA580C',
    elevatedTopNeon: '#C2410C',
    elevatedStrokeClassic: '#FDBA74',
    elevatedStrokeNeon: 'rgba(253, 186, 116, 0.85)',
    wallLeftNeon: '#431407',
    wallRightNeon: '#7C2D12',
    wallLeftStrokeNeon: 'rgba(249, 115, 22, 0.45)',
    wallRightStrokeNeon: 'rgba(251, 146, 60, 0.52)',
    accentHex: '#FB923C',
  },
  'zone-3': {
    id: 'zone-3',
    labelId: 'Brankas Matriks Giok',
    labelEn: 'Jade Matrix Vault',
    bgClassic: '#0B3B3A',
    bgNeon: '#041C1E',
    primaryGlowRgba: 'rgba(20, 184, 166, 0.24)',
    secondaryGlowRgba: 'rgba(163, 230, 53, 0.14)',
    particleColors: ['rgba(45, 212, 191, 0.72)', 'rgba(163, 230, 53, 0.58)', 'rgba(236, 253, 245, 0.45)'],
    pathTopClassic: '#0D9488',
    pathTopNeon: '#0F766E',
    pathStrokeClassic: '#5EEAD4',
    pathStrokeNeon: 'rgba(45, 212, 191, 0.72)',
    elevatedTopClassic: '#14B8A6',
    elevatedTopNeon: '#0D9488',
    elevatedStrokeClassic: '#99F6E4',
    elevatedStrokeNeon: 'rgba(94, 234, 212, 0.85)',
    wallLeftNeon: '#113032',
    wallRightNeon: '#15474A',
    wallLeftStrokeNeon: 'rgba(45, 212, 191, 0.45)',
    wallRightStrokeNeon: 'rgba(94, 234, 212, 0.52)',
    accentHex: '#2DD4BF',
  },
  'zone-4': {
    id: 'zone-4',
    labelId: 'Inti Prisma Violet',
    labelEn: 'Prism Violet Core',
    bgClassic: '#271A59',
    bgNeon: '#12092E',
    primaryGlowRgba: 'rgba(139, 92, 246, 0.26)',
    secondaryGlowRgba: 'rgba(56, 189, 248, 0.15)',
    particleColors: ['rgba(196, 181, 253, 0.72)', 'rgba(129, 140, 248, 0.62)', 'rgba(244, 114, 182, 0.48)'],
    pathTopClassic: '#5B21B6',
    pathTopNeon: '#4C1D95',
    pathStrokeClassic: '#A78BFA',
    pathStrokeNeon: 'rgba(167, 139, 250, 0.75)',
    elevatedTopClassic: '#7C3AED',
    elevatedTopNeon: '#6D28D9',
    elevatedStrokeClassic: '#DDD6FE',
    elevatedStrokeNeon: 'rgba(196, 181, 253, 0.88)',
    wallLeftNeon: '#2E1065',
    wallRightNeon: '#3B0764',
    wallLeftStrokeNeon: 'rgba(167, 139, 250, 0.48)',
    wallRightStrokeNeon: 'rgba(196, 181, 253, 0.54)',
    accentHex: '#A78BFA',
  },
  'zone-5': {
    id: 'zone-5',
    labelId: 'Benteng Sakura Koral',
    labelEn: 'Sakura Fortress Grid',
    bgClassic: '#3D1333',
    bgNeon: '#1D061A',
    primaryGlowRgba: 'rgba(236, 72, 153, 0.24)',
    secondaryGlowRgba: 'rgba(251, 191, 36, 0.14)',
    particleColors: ['rgba(244, 114, 182, 0.7)', 'rgba(253, 224, 71, 0.52)', 'rgba(255, 241, 242, 0.42)'],
    pathTopClassic: '#9D174D',
    pathTopNeon: '#831843',
    pathStrokeClassic: '#F472B6',
    pathStrokeNeon: 'rgba(244, 114, 182, 0.72)',
    elevatedTopClassic: '#BE185D',
    elevatedTopNeon: '#9D174D',
    elevatedStrokeClassic: '#F9A8D4',
    elevatedStrokeNeon: 'rgba(249, 168, 212, 0.85)',
    wallLeftNeon: '#500724',
    wallRightNeon: '#700C35',
    wallLeftStrokeNeon: 'rgba(244, 114, 182, 0.45)',
    wallRightStrokeNeon: 'rgba(249, 168, 212, 0.52)',
    accentHex: '#F472B6',
  },
  'zone-debug': {
    id: 'zone-debug',
    labelId: 'Lab Forensik Bug',
    labelEn: 'Bug Forensics Lab',
    bgClassic: '#361A10',
    bgNeon: '#1A0A06',
    primaryGlowRgba: 'rgba(249, 115, 22, 0.24)',
    secondaryGlowRgba: 'rgba(168, 85, 247, 0.14)',
    particleColors: ['rgba(251, 146, 60, 0.7)', 'rgba(248, 113, 113, 0.55)', 'rgba(254, 215, 170, 0.45)'],
    pathTopClassic: '#B45309',
    pathTopNeon: '#92400E',
    pathStrokeClassic: '#FBBF24',
    pathStrokeNeon: 'rgba(251, 146, 60, 0.72)',
    elevatedTopClassic: '#D97706',
    elevatedTopNeon: '#B45309',
    elevatedStrokeClassic: '#FDE68A',
    elevatedStrokeNeon: 'rgba(253, 186, 116, 0.86)',
    wallLeftNeon: '#451A03',
    wallRightNeon: '#78350F',
    wallLeftStrokeNeon: 'rgba(245, 158, 11, 0.45)',
    wallRightStrokeNeon: 'rgba(251, 191, 36, 0.5)',
    accentHex: '#FB923C',
  },
  'zone-ai': {
    id: 'zone-ai',
    labelId: 'Nexus Sensor KA',
    labelEn: 'AI Sensor Nexus',
    bgClassic: '#2D104A',
    bgNeon: '#140629',
    primaryGlowRgba: 'rgba(217, 70, 239, 0.26)',
    secondaryGlowRgba: 'rgba(34, 211, 238, 0.16)',
    particleColors: ['rgba(232, 121, 249, 0.72)', 'rgba(34, 211, 238, 0.62)', 'rgba(250, 232, 255, 0.45)'],
    pathTopClassic: '#86198F',
    pathTopNeon: '#701A75',
    pathStrokeClassic: '#E879F9',
    pathStrokeNeon: 'rgba(232, 121, 249, 0.75)',
    elevatedTopClassic: '#A21CAF',
    elevatedTopNeon: '#86198F',
    elevatedStrokeClassic: '#F5D0FE',
    elevatedStrokeNeon: 'rgba(240, 171, 252, 0.88)',
    wallLeftNeon: '#3B0764',
    wallRightNeon: '#581C87',
    wallLeftStrokeNeon: 'rgba(217, 70, 239, 0.46)',
    wallRightStrokeNeon: 'rgba(34, 211, 238, 0.48)',
    accentHex: '#E879F9',
  },
  'zone-expedition': {
    id: 'zone-expedition',
    labelId: 'Ekspedisi Aurora Kuantum',
    labelEn: 'Quantum Aurora Sector',
    bgClassic: '#0E345A',
    bgNeon: '#051430',
    primaryGlowRgba: 'rgba(56, 189, 248, 0.25)',
    secondaryGlowRgba: 'rgba(16, 185, 129, 0.16)',
    particleColors: ['rgba(56, 189, 248, 0.7)', 'rgba(250, 204, 21, 0.56)', 'rgba(52, 211, 153, 0.55)'],
    pathTopClassic: '#0F766E',
    pathTopNeon: '#115E59',
    pathStrokeClassic: '#5EEAD4',
    pathStrokeNeon: 'rgba(45, 212, 191, 0.72)',
    elevatedTopClassic: '#0D9488',
    elevatedTopNeon: '#0F766E',
    elevatedStrokeClassic: '#99F6E4',
    elevatedStrokeNeon: 'rgba(103, 232, 249, 0.86)',
    wallLeftNeon: '#172554',
    wallRightNeon: '#1E3A8A',
    wallLeftStrokeNeon: 'rgba(56, 189, 248, 0.48)',
    wallRightStrokeNeon: 'rgba(94, 234, 212, 0.48)',
    accentHex: '#38BDF8',
  },
};

export function getSectorBiome(zoneId?: string): SectorBiomePalette {
  if (zoneId && BIOMES[zoneId]) {
    return BIOMES[zoneId];
  }
  return BIOMES['zone-1'];
}

export function getBiomeLabel(biome: SectorBiomePalette, lang: UiLanguage = 'id'): string {
  return lang === 'en' ? biome.labelEn : biome.labelId;
}
