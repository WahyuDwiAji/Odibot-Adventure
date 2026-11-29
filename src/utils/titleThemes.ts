export type TitleThemeTier = 1 | 2 | 3 | 4 | 5;

export interface TitleBackgroundTheme {
  tier: TitleThemeTier;
  id: string;
  name: string;
  baseBg: string;
  topGlowColor: string;
  bottomGlowColor: string;
  streamColors: string[];
  circuitColor: string;
  circuitPulseColor: string;
  circuitCount: number;
  shootingStarColor: string;
  shootingStarTrailColor: string;
  shootingStarMaxActive: number;
  auroraParticles: number;
  codingTokens: string[];
}

export function getTitleBackgroundTheme(params: {
  completedCount: number;
  totalStars: number;
  unlockedBadgesCount: number;
}): TitleBackgroundTheme {
  const { completedCount, totalStars, unlockedBadgesCount } = params;

  // Tier 5: Master Odibot / Grand Champion
  if (completedCount >= 58 || unlockedBadgesCount >= 9 || totalStars >= 165) {
    return {
      tier: 5,
      id: 'master-gold',
      name: 'Kosmosa Juara Emas',
      baseBg: '#090814',
      topGlowColor: 'rgba(245, 158, 11, 0.25)',
      bottomGlowColor: 'rgba(34, 211, 238, 0.20)',
      streamColors: ['#FBBF24', '#22D3EE', '#FDE68A', '#34D399'],
      circuitColor: 'rgba(251, 191, 36, 0.22)',
      circuitPulseColor: '#FDE68A',
      circuitCount: 10,
      shootingStarColor: '#FEF08A',
      shootingStarTrailColor: '#F59E0B',
      shootingStarMaxActive: 4,
      auroraParticles: 24,
      codingTokens: [
        'master_ai()',
        'return optimal',
        'F1(F2(ulang))',
        'kristal += 3',
        'if sensor_ka():',
        'while energi > 0:',
        'for i in range(6):',
        'odibot.maju()',
        '0101',
        '{ ... }',
      ],
    };
  }

  // Tier 4: Arsitek Kecerdasan Artifisial
  if (completedCount >= 35 || unlockedBadgesCount >= 7 || totalStars >= 95) {
    return {
      tier: 4,
      id: 'nebula-ai',
      name: 'Nebula Logika KA',
      baseBg: '#080817',
      topGlowColor: 'rgba(168, 85, 247, 0.26)',
      bottomGlowColor: 'rgba(236, 72, 153, 0.19)',
      streamColors: ['#C084FC', '#F472B6', '#22D3EE', '#E879F9'],
      circuitColor: 'rgba(192, 132, 252, 0.22)',
      circuitPulseColor: '#F0ABFC',
      circuitCount: 8,
      shootingStarColor: '#F5D0FE',
      shootingStarTrailColor: '#A855F7',
      shootingStarMaxActive: 3,
      auroraParticles: 18,
      codingTokens: [
        'if jalan_aman():',
        'saklar = True',
        'def fungsi_f1():',
        'list_rute[i]',
        'else: putar()',
        'F1(maju)',
        'while baterai > 0:',
        'odibot.lompat()',
        'return True',
        '0101',
      ],
    };
  }

  // Tier 3: Insinyur Algoritma
  if (completedCount >= 15 || unlockedBadgesCount >= 4 || totalStars >= 40) {
    return {
      tier: 3,
      id: 'aurora-matrix',
      name: 'Aurora Algoritma',
      baseBg: '#060D14',
      topGlowColor: 'rgba(16, 185, 129, 0.24)',
      bottomGlowColor: 'rgba(20, 184, 166, 0.19)',
      streamColors: ['#34D399', '#2DD4BF', '#22D3EE', '#A7F3D0'],
      circuitColor: 'rgba(52, 211, 153, 0.22)',
      circuitPulseColor: '#6EE7B7',
      circuitCount: 6,
      shootingStarColor: '#A7F3D0',
      shootingStarTrailColor: '#10B981',
      shootingStarMaxActive: 2,
      auroraParticles: 12,
      codingTokens: [
        'F1(ulang)',
        'list_rute[0]',
        'def fungsi_f1():',
        'for i in range(4):',
        'ambil_kristal()',
        'odibot.maju()',
        'if biru:',
        'baterai -= 1',
        '{ ... }',
      ],
    };
  }

  // Tier 2: Penjelajah Logika
  if (completedCount >= 3 || unlockedBadgesCount >= 1 || totalStars >= 6) {
    return {
      tier: 2,
      id: 'cyber-circuit',
      name: 'Sirkuit Siber',
      baseBg: '#070A17',
      topGlowColor: 'rgba(99, 102, 241, 0.25)',
      bottomGlowColor: 'rgba(34, 211, 238, 0.18)',
      streamColors: ['#818CF8', '#22D3EE', '#38BDF8', '#A5B4FC'],
      circuitColor: 'rgba(129, 140, 248, 0.22)',
      circuitPulseColor: '#67E8F9',
      circuitCount: 4,
      shootingStarColor: '#E0F2FE',
      shootingStarTrailColor: '#38BDF8',
      shootingStarMaxActive: 1,
      auroraParticles: 6,
      codingTokens: [
        'for i in range(3):',
        'baterai -= 1',
        'while energi > 0:',
        'odibot.maju()',
        'ambil_kristal()',
        'putar_kanan()',
        'lompat()',
        '0101',
      ],
    };
  }

  // Tier 1: Awal Petualangan
  return {
    tier: 1,
    id: 'deep-space',
    name: 'Angkasa Dasar',
    baseBg: '#070B14',
    topGlowColor: 'rgba(6, 182, 212, 0.22)',
    bottomGlowColor: 'rgba(139, 92, 246, 0.18)',
    streamColors: ['#22D3EE', '#38BDF8', '#A78BFA', '#34D399'],
    circuitColor: 'rgba(34, 211, 238, 0.14)',
    circuitPulseColor: '#67E8F9',
    circuitCount: 0,
    shootingStarColor: '#E0F2FE',
    shootingStarTrailColor: '#22D3EE',
    shootingStarMaxActive: 0,
    auroraParticles: 0,
    codingTokens: [
      'odibot.maju()',
      'putar_kanan()',
      'lompat()',
      'ambil_kristal()',
      'for i in range(2):',
      '0101',
      '{ ... }',
    ],
  };
}
