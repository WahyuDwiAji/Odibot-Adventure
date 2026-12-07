import { ALL_LEVELS } from './levels';
import { EducationStage, LevelDefinition, UserProgress } from '../types/game';

export type CurriculumFase = 'FASE_B' | 'FASE_C' | 'FASE_D' | 'FASE_E' | 'FASE_F';

export const ALL_CURRICULUM_FASES: CurriculumFase[] = [
  'FASE_B',
  'FASE_C',
  'FASE_D',
  'FASE_E',
  'FASE_F',
];

export const EDUCATION_STAGES: EducationStage[] = ['SD', 'SMP', 'SMA'];

export interface EducationStageMeta {
  id: EducationStage;
  label: string;
  shortLabel: string;
  gradeRange: string;
  faseLabel: string;
  phases: CurriculumFase[];
  accentHex: string;
  tagline: string;
  description: string;
  defaultLevelId: string;
}

export const EDUCATION_STAGE_META: Record<EducationStage, EducationStageMeta> = {
  SD: {
    id: 'SD',
    label: 'Sekolah Dasar (SD / MI)',
    shortLabel: 'SD',
    gradeRange: 'Kelas 3–6 SD',
    faseLabel: 'Fase B & Fase C',
    phases: ['FASE_B', 'FASE_C'],
    accentHex: '#10B981',
    tagline: 'Runtunan Gerak, Loop Dasar & Agen Sensor',
    description:
      'Dirancang bertahap untuk anak SD: mulai dari urutan perintah langkah demi langkah, saklar sederhana, perulangan For dasar, hingga pengenalan agen sensor warna dan mendorong peti.',
    defaultLevelId: 'lvl-1-1',
  },
  SMP: {
    id: 'SMP',
    label: 'Sekolah Menengah Pertama (SMP / MTs)',
    shortLabel: 'SMP',
    gradeRange: 'Kelas 7–9 SMP',
    faseLabel: 'Fase D',
    phases: ['FASE_D'],
    accentHex: '#06B6D4',
    tagline: 'Struktur Data List, Fungsi Modular F1/F2 & Debugging',
    description:
      'Memperdalam berpikir komputasional SMP Fase D: perulangan bersyarat While, pengindeksan Array/List, dekomposisi subrutin fungsi F1/F2, portal, dan laboratorium debugging kode.',
    defaultLevelId: 'lvl-2-6',
  },
  SMA: {
    id: 'SMA',
    label: 'Sekolah Menengah Atas (SMA / SMK / MA)',
    shortLabel: 'SMA',
    gradeRange: 'Kelas 10–12 SMA/SMK',
    faseLabel: 'Fase E & Fase F',
    phases: ['FASE_E', 'FASE_F'],
    accentHex: '#A855F7',
    tagline: 'Python 3, Logika AND/OR/NOT, Pohon Keputusan & Pathfinding KA',
    description:
      'Menantang siswa SMA/SMK dengan algoritma efisien & pemrograman Python, array 2D, gerbang logika majemuk AND/OR/NOT, manajemen energi surya, serta arena ekspedisi 12×8 skala besar.',
    defaultLevelId: 'lvl-2-10',
  },
};

export interface CurriculumFaseMeta {
  fase: CurriculumFase;
  stage: EducationStage;
  label: string;
  shortLabel: string;
  jenjang: string;
  fokus: string;
  cpUmum: string;
}

export const CURRICULUM_FASE_META: Record<CurriculumFase, CurriculumFaseMeta> = {
  FASE_B: {
    fase: 'FASE_B',
    stage: 'SD',
    label: 'Fase B',
    shortLabel: 'Fase B (SD 3–4)',
    jenjang: 'SD / MI Kelas 3–4',
    fokus: 'Berpikir Komputasional Awal, Runtunan Gerak & Pola Sederhana',
    cpUmum:
      'Peserta didik mampu menyusun serangkaian langkah instruksi terurut (algoritma sekuensial) untuk mengarahkan objek pada bidang berpetak, mengenal konsep belok dan lompat rintangan, serta mengenali pola langkah berulang sederhana.',
  },
  FASE_C: {
    fase: 'FASE_C',
    stage: 'SD',
    label: 'Fase C',
    shortLabel: 'Fase C (SD 5–6)',
    jenjang: 'SD / MI Kelas 5–6',
    fokus: 'Variabel Baterai, Perulangan Terhitung (For), & Literasi KA Dasar',
    cpUmum:
      'Peserta didik mampu memahami permasalahan logis sehari-hari, menerapkan pemikiran komputasional untuk mengoptimalkan urutan dengan perulangan (For Loop), melacak perubahan state variabel sederhana, serta mengenal agen cerdas berbasis sensor warna dan aturan Jika–Maka.',
  },
  FASE_D: {
    fase: 'FASE_D',
    stage: 'SMP',
    label: 'Fase D',
    shortLabel: 'Fase D (SMP 7–9)',
    jenjang: 'SMP / MTs Kelas 7–9',
    fokus: 'Struktur Data List/Array, Dekomposisi Fungsi Modular, & Debugging',
    cpUmum:
      'Peserta didik mampu menerapkan berpikir komputasional untuk menghasilkan solusi efisien menggunakan struktur data diskrit (List/Array berindeks), dekomposisi masalah menjadi subrutin fungsi (F1/F2), perulangan bersyarat (While), serta menelusuri jejak eksekusi dan memperbaiki bug program.',
  },
  FASE_E: {
    fase: 'FASE_E',
    stage: 'SMA',
    label: 'Fase E',
    shortLabel: 'Fase E (SMA 10)',
    jenjang: 'SMA / SMK / MA Kelas 10',
    fokus: 'Transisi Python 3, Optimasi Algoritma, & Logika Boolean Majemuk',
    cpUmum:
      'Peserta didik mampu merancang dan menganalisis strategi algoritmik yang efisien dalam bahasa pemrograman prosedural/teks (Python 3), mengolah array multi-dimensi, serta memadukan operator logika Boolean (AND, OR, NOT) untuk pengambilan keputusan dinamis.',
  },
  FASE_F: {
    fase: 'FASE_F',
    stage: 'SMA',
    label: 'Fase F',
    shortLabel: 'Fase F (SMA 11–12)',
    jenjang: 'SMA / SMK / MA Kelas 11–12',
    fokus: 'Rekayasa Sistem Otonom, Pohon Keputusan KA, & Heuristik Pathfinding',
    cpUmum:
      'Peserta didik mampu merekayasa arsitektur solusi modular kompleks berskala besar, membangun pohon keputusan bercabang (Nested Decision Tree) berbasis gerbang logika majemuk pada sistem Kecerdasan Artifisial, serta menyusun navigasi efisien pada grid luas multi-kendala.',
  },
};

export interface CpAtpItem {
  code: string;
  stage: EducationStage;
  fase: CurriculumFase;
  jenjang: string;
  elemen: string;
  cpSummary: string;
  tujuanPembelajaran: string;
  indikatorKetercapaian: string[];
  recommendedSectorId: string;
  mappedLevelIds: string[];
  konsepKunci: string[];
  quizId?: string;
}

export const CP_ATP_ITEMS: CpAtpItem[] = [
  // =========================================================================
  // JENJANG SD / MI — FASE B (Kelas 3–4) & FASE C (Kelas 5–6) — 22 Misi
  // =========================================================================
  {
    code: 'ATP-B.1',
    stage: 'SD',
    fase: 'FASE_B',
    jenjang: 'Kelas 3–4 SD',
    elemen: 'Berpikir Komputasional (BK): Runtunan Dasar',
    cpSummary:
      'Menyusun langkah terurut (algoritma sekuensial), arah belok kiri/kanan, lompat tebing, dan memperbaiki salah arah.',
    tujuanPembelajaran:
      'Peserta didik mampu merangkai 3–6 instruksi gerak berurutan untuk mengantar robot mengambil kristal menuju target.',
    indikatorKetercapaian: [
      'Mengurutkan perintah Maju, Belok Kiri/Kanan, dan Lompat dengan tepat.',
      'Memperbaiki satu kesalahan arah belok pada program sederhana.',
    ],
    recommendedSectorId: 'zone-1',
    mappedLevelIds: ['lvl-1-1', 'lvl-1-2', 'lvl-1-3', 'dbg-1'],
    konsepKunci: ['Runtunan (Sequence)', 'Orientasi Arah', 'Lompat Elevasi'],
    quizId: 'quiz-zone-1',
  },
  {
    code: 'ATP-B.2',
    stage: 'SD',
    fase: 'FASE_B',
    jenjang: 'Kelas 3–4 SD',
    elemen: 'Algoritma Dasar: Pola Berulang & Saklar',
    cpSummary:
      'Mengenali pola gerak yang sama (seperti persegi/lurus) dan menyederhanakannya menggunakan blok Ulangi dasar.',
    tujuanPembelajaran:
      'Peserta didik mampu menekan saklar pembuka jalan serta menggunakan blok Ulangi (Repeat) untuk pola persegi sederhana.',
    indikatorKetercapaian: [
      'Menemukan pola langkah berulang pada lintasan persegi atau lurus.',
      'Mengaktifkan saklar untuk menonaktifkan rintangan laser.',
    ],
    recommendedSectorId: 'zone-2',
    mappedLevelIds: ['lvl-1-4', 'lvl-1-5', 'lvl-2-1', 'lvl-2-3'],
    konsepKunci: ['Pengenalan Pola', 'Loop Ulangi Dasar', 'Saklar Biner'],
    quizId: 'quiz-zone-2',
  },
  {
    code: 'ATP-C.1',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Berpikir Komputasional (BK): Variabel & Efisiensi',
    cpSummary:
      'Memahami perubahan nilai memori (variabel baterai/saklar) dan menyusun langkah hemat energi pada rute bertingkat.',
    tujuanPembelajaran:
      'Peserta didik mampu membaca mutasi nilai variabel baterai serta mengoordinasikan dua saklar pengaman secara berurutan.',
    indikatorKetercapaian: [
      'Menjelaskan perubahan nilai variabel baterai setiap langkah robot.',
      'Menyelesaikan tantangan koordinasi multi-saklar tanpa kehabisan baterai.',
    ],
    recommendedSectorId: 'zone-1',
    mappedLevelIds: ['lvl-1-6', 'lvl-1-7', 'lvl-1-8', 'lvl-1-9', 'lvl-1-10'],
    konsepKunci: ['Variabel RAM', 'State Mutation', 'Anggaran Langkah'],
    quizId: 'quiz-zone-1',
  },
  {
    code: 'ATP-C.2',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Algoritma & Pemrograman Visual: Iterasi Efisien',
    cpSummary:
      'Menyederhanakan lintasan zig-zag dan tangga berulang dengan For/While dasar serta memperbaiki kesalahan jumlah loop.',
    tujuanPembelajaran:
      'Peserta didik mampu mengganti tumpukan blok berulang menjadi loop efisien (prinsip DRY) dan memperbaiki loop berlebih.',
    indikatorKetercapaian: [
      'Mengoptimalkan jumlah blok agar memenuhi target efisiensi 3 bintang.',
      'Mendeteksi bug Off-by-One (kelebihan/kekurangan 1 hitungan loop).',
    ],
    recommendedSectorId: 'zone-2',
    mappedLevelIds: ['lvl-2-2', 'lvl-2-4', 'lvl-2-5', 'dbg-2'],
    konsepKunci: ['For Loop & DRY', 'While Dasar', 'Debug Hitungan Loop'],
    quizId: 'quiz-zone-2',
  },
  {
    code: 'ATP-C.3',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Literasi Kecerdasan Artifisial (KA) & Agen Sensor',
    cpSummary:
      'Mengenal cara kerja agen cerdas membaca sensor warna/halangan untuk mengambil keputusan Jika–Maka (If–Else) sederhana.',
    tujuanPembelajaran:
      'Peserta didik mampu menyimulasikan respon agen otonom (Odibot) berdasarkan sensor ubin warna/rintangan serta mendorong peti.',
    indikatorKetercapaian: [
      'Membedakan input sensor lingkungan (ubin biru / rintangan) dan aksi output.',
      'Menerapkan aturan Jika–Maka (If-Else) dasar dan interaksi peti jembatan.',
    ],
    recommendedSectorId: 'zone-ai',
    mappedLevelIds: ['lvl-5-1', 'lvl-5-2', 'lvl-5-11', 'lvl-7-1', 'lvl-7-2'],
    konsepKunci: ['Agen Cerdas', 'Sensor Warna & Halangan', 'If-Else Dasar'],
    quizId: 'quiz-zone-5',
  },

  // =========================================================================
  // JENJANG SMP / MTs — FASE D (Kelas 7–9) — 28 Misi
  // =========================================================================
  {
    code: 'ATP-D.1',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Struktur Data Diskrit (List / Array) & Iterasi',
    cpSummary:
      'Memanfaatkan struktur data linier (List/Array berindeks 0) serta perulangan bersarang dan tangga berulang.',
    tujuanPembelajaran:
      'Peserta didik mampu mengeksekusi antrean instruksi dalam List/Array (FIFO & traversal) serta loop multi-sumbu.',
    indikatorKetercapaian: [
      'Memahami pengindeksan berbasis nol (Zero-Based Indexing) pada List instruksi.',
      'Menggabungkan struktur data List dengan loop berhitung maupun While baterai.',
    ],
    recommendedSectorId: 'zone-3',
    mappedLevelIds: [
      'lvl-2-6',
      'lvl-2-7',
      'lvl-2-8',
      'lvl-2-9',
      'lvl-3-1',
      'lvl-3-2',
      'lvl-3-3',
      'lvl-3-4',
      'lvl-3-5',
    ],
    konsepKunci: ['List / Array', 'Zero-Based Indexing', 'Loop Bersarang'],
    quizId: 'quiz-zone-3',
  },
  {
    code: 'ATP-D.2',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Dekomposisi & Pemrograman Modular (Subrutin F1/F2)',
    cpSummary:
      'Memecah persoalan navigasi kompleks menjadi sub-masalah dan merangkumnya ke dalam fungsi modular F1 dan F2.',
    tujuanPembelajaran:
      'Peserta didik mampu merancang prosedur modular F1/F2 yang dapat dipanggil berulang dari program utama (Code Reusability).',
    indikatorKetercapaian: [
      'Mendekomposisi pola lintasan piramida dan tangga menjadi fungsi F1 dan F2.',
      'Melakukan refaktorisasi kode panjang menjadi panggilan subrutin yang bersih.',
    ],
    recommendedSectorId: 'zone-4',
    mappedLevelIds: ['lvl-4-1', 'lvl-4-2', 'lvl-4-3', 'lvl-4-4', 'lvl-4-5', 'lvl-4-6'],
    konsepKunci: ['Dekomposisi', 'Abstraksi Prosedur', 'Fungsi F1 / F2'],
    quizId: 'quiz-zone-4',
  },
  {
    code: 'ATP-D.3',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Percabangan Selektif, Sensor & Portal Koordinat',
    cpSummary:
      'Menerapkan penyaringan kondisi (filtering), sensor ganda biru/kuning, saklar pengaman, dan lompatan portal kuantum.',
    tujuanPembelajaran:
      'Peserta didik mampu mengendalikan alur program dengan percabangan selektif dan navigasi portal antar platform.',
    indikatorKetercapaian: [
      'Menyaring objek target menggunakan sensor spektrum ganda dalam loop.',
      'Merencanakan perpindahan koordinat melalui gerbang teleportasi portal.',
    ],
    recommendedSectorId: 'zone-5',
    mappedLevelIds: ['lvl-5-3', 'lvl-5-4', 'lvl-5-5', 'lvl-5-6', 'lvl-5-12', 'lvl-7-3'],
    konsepKunci: ['Filtering Query', 'Dual Sensor If-Else', 'Portal Koordinat'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-D.4',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Pengujian Program, Trace Table & Debugging Siber',
    cpSummary:
      'Menelusuri alur eksekusi step-by-step, memasang breakpoint, dan memperbaiki bug logika, saklar, maupun infinite loop.',
    tujuanPembelajaran:
      'Peserta didik mampu membaca trace inspektor memori RAM dan memperbaiki bug regresi fungsi, inversi arah, serta infinite loop.',
    indikatorKetercapaian: [
      'Menggunakan Step / Breakpoint Debugger untuk menemukan baris instruksi penyebab error.',
      'Memperbaiki kasus infinite loop pada kondisi While dan desinkronisasi subrutin F1/F2.',
    ],
    recommendedSectorId: 'zone-debug',
    mappedLevelIds: ['dbg-3', 'dbg-4', 'dbg-5', 'dbg-6', 'dbg-7', 'dbg-9', 'lvl-3-6'],
    konsepKunci: ['Trace Table', 'Breakpoint Debugger', 'Infinite Loop Fix'],
    quizId: 'quiz-zone-6',
  },

  // =========================================================================
  // JENJANG SMA / SMK / MA — FASE E (Kelas 10) & FASE F (Kelas 11–12) — 26 Misi
  // =========================================================================
  {
    code: 'ATP-E.1',
    stage: 'SMA',
    fase: 'FASE_E',
    jenjang: 'Kelas 10 SMA/SMK',
    elemen: 'Algoritma Efisien, Array 2D & Transisi Python 3',
    cpSummary:
      'Merancang algoritma sapuan matriks, array multi-dimensi, pengecekan panjang array, dan fungsi modular lintas arena.',
    tujuanPembelajaran:
      'Peserta didik mampu menulis dan mengoptimalkan algoritma Python 3 yang memadukan struktur data 2D dengan subrutin F1/F2.',
    indikatorKetercapaian: [
      'Menggunakan sintaks Python 3 (def, for, if/else) untuk navigasi grid 2D.',
      'Menerapkan fungsi modular F1/F2 untuk ekstraksi kristal di grid 4 sudut simetris.',
    ],
    recommendedSectorId: 'zone-3',
    mappedLevelIds: [
      'lvl-2-10',
      'lvl-3-7',
      'lvl-3-8',
      'lvl-3-9',
      'lvl-3-10',
      'lvl-4-7',
      'lvl-4-8',
      'lvl-4-9',
    ],
    konsepKunci: ['Python 3 Teks', 'Array 2D & Length Check', 'Modular Reusability'],
    quizId: 'quiz-zone-3',
  },
  {
    code: 'ATP-E.2',
    stage: 'SMA',
    fase: 'FASE_E',
    jenjang: 'Kelas 10 SMA/SMK',
    elemen: 'Logika Boolean Majemuk (AND/OR/NOT) & Forensik',
    cpSummary:
      'Mengombinasikan operator logika AND/OR/NOT, manajemen state baterai dinamis, dan mengaudit kondisi Boolean terbalik.',
    tujuanPembelajaran:
      'Peserta didik mampu mengevaluasi gerbang logika majemuk, manajemen sel surya, serta memperbaiki negasi kondisi yang keliru.',
    indikatorKetercapaian: [
      'Menggabungkan kondisi sensor warna dan variabel baterai dalam gerbang AND.',
      'Mendiagnosis bug kondisi Boolean terbalik (Inverted Condition) pada skrip kontrol.',
    ],
    recommendedSectorId: 'zone-5',
    mappedLevelIds: ['lvl-5-7', 'lvl-5-8', 'lvl-5-9', 'lvl-5-13', 'dbg-8', 'lvl-7-4'],
    konsepKunci: ['Gerbang AND/OR/NOT', 'Manajemen Energi', 'Audit Logika Boolean'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-F.1',
    stage: 'SMA',
    fase: 'FASE_F',
    jenjang: 'Kelas 11–12 SMA/SMK',
    elemen: 'Rekayasa Pohon Keputusan KA & Arsitektur Sistem',
    cpSummary:
      'Membangun pohon keputusan bertingkat (Nested Decision Tree), gerbang logika AND/OR agen cerdas, dan forensik crash sistem.',
    tujuanPembelajaran:
      'Peserta didik mampu merekayasa sistem kontrol otonom dengan pohon keputusan majemuk dan menyelesaikan audit crash dump penuh.',
    indikatorKetercapaian: [
      'Merancang Nested If-Else serta gerbang logika majemuk AND/OR pada agen KA.',
      'Menuntaskan uji kompetensi arsitektur modular dan forensik crash dump tingkat Master.',
    ],
    recommendedSectorId: 'zone-ai',
    mappedLevelIds: ['lvl-4-10', 'lvl-5-10', 'lvl-5-14', 'lvl-7-5', 'lvl-7-6', 'dbg-10'],
    konsepKunci: ['Decision Tree KA', 'Logika Majemuk AND/OR', 'Arsitektur Master'],
    quizId: 'quiz-zone-6',
  },
  {
    code: 'ATP-F.2',
    stage: 'SMA',
    fase: 'FASE_F',
    jenjang: 'Kelas 11–12 SMA/SMK',
    elemen: 'Heuristik Pathfinding (BFS/A*) & Ekspedisi Skala Besar',
    cpSummary:
      'Menyusun strategi pencarian jalur optimal di arena raksasa hingga 12×8 dengan manajemen energi, EMP, dan portal ganda.',
    tujuanPembelajaran:
      'Peserta didik mampu menerapkan pemikiran heuristik pencarian jalur dan menangani anomali dinamis pada arena skala penuh.',
    indikatorKetercapaian: [
      'Menavigasi koridor dan labirin besar (11×7 s.d. 12×8) dengan anggaran blok efisien.',
      'Mengintegrasikan pengisian daya, mekanik EMP, dan portal ganda secara optimal.',
    ],
    recommendedSectorId: 'zone-expedition',
    mappedLevelIds: ['lvl-8-1', 'lvl-8-2', 'lvl-8-3', 'lvl-8-4', 'lvl-8-5', 'lvl-8-6'],
    konsepKunci: ['Pathfinding A* & BFS', 'Optimasi Skala 12×8', 'Sistem Multi-Kendala'],
    quizId: 'quiz-zone-5',
  },
];

export interface LevelCurriculumInfo {
  stage: EducationStage;
  fase: CurriculumFase;
  atpCode: string;
  elemen: string;
  tujuanPembelajaran: string;
  cpSummary: string;
  jenjangLabel: string;
}

const LEVEL_CURRICULUM_MAP = new Map<string, LevelCurriculumInfo>();
for (const item of CP_ATP_ITEMS) {
  for (const levelId of item.mappedLevelIds) {
    if (!LEVEL_CURRICULUM_MAP.has(levelId)) {
      LEVEL_CURRICULUM_MAP.set(levelId, {
        stage: item.stage,
        fase: item.fase,
        atpCode: item.code,
        elemen: item.elemen,
        tujuanPembelajaran: item.tujuanPembelajaran,
        cpSummary: item.cpSummary,
        jenjangLabel: item.jenjang,
      });
    }
  }
}

const FALLBACK_INFO: LevelCurriculumInfo = {
  stage: 'SD',
  fase: 'FASE_C',
  atpCode: 'ATP-C.1',
  elemen: 'Berpikir Komputasional',
  tujuanPembelajaran: 'Menyusun algoritma gerak robot secara sistematis.',
  cpSummary: 'Menerapkan pemikiran komputasional dasar.',
  jenjangLabel: 'Kelas 5–6 SD',
};

export function getLevelCurriculumInfo(levelId: string): LevelCurriculumInfo {
  return LEVEL_CURRICULUM_MAP.get(levelId) || FALLBACK_INFO;
}

export function getStageForLevelId(levelId: string): EducationStage {
  return getLevelCurriculumInfo(levelId).stage;
}

export function getFaseForLevelId(levelId: string): CurriculumFase {
  return getLevelCurriculumInfo(levelId).fase;
}

export function getLevelsForStage(stage: EducationStage): LevelDefinition[] {
  const orderedIds: string[] = [];
  const seen = new Set<string>();
  for (const item of CP_ATP_ITEMS) {
    if (item.stage !== stage) continue;
    for (const id of item.mappedLevelIds) {
      if (!seen.has(id)) {
        seen.add(id);
        orderedIds.push(id);
      }
    }
  }
  const byId = new Map(ALL_LEVELS.map((l) => [l.id, l]));
  return orderedIds
    .map((id) => byId.get(id))
    .filter((l): l is LevelDefinition => Boolean(l));
}

export function getLevelsForFase(fase: CurriculumFase): LevelDefinition[] {
  const orderedIds: string[] = [];
  const seen = new Set<string>();
  for (const item of CP_ATP_ITEMS) {
    if (item.fase !== fase) continue;
    for (const id of item.mappedLevelIds) {
      if (!seen.has(id)) {
        seen.add(id);
        orderedIds.push(id);
      }
    }
  }
  const byId = new Map(ALL_LEVELS.map((l) => [l.id, l]));
  return orderedIds
    .map((id) => byId.get(id))
    .filter((l): l is LevelDefinition => Boolean(l));
}

export function getStageProgressStats(
  progress: UserProgress,
  stage: EducationStage
): { completed: number; total: number; stars: number; maxStars: number; percent: number } {
  const levels = getLevelsForStage(stage);
  const total = levels.length;
  let completed = 0;
  let stars = 0;
  for (const lvl of levels) {
    const rec = progress.completedLevels[lvl.id];
    if (rec) {
      completed += 1;
      stars += rec.stars || 0;
    }
  }
  const maxStars = total * 3;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, stars, maxStars, percent };
}

/**
 * Firestore classrooms & community_levels strictly validate ['FASE_C', 'FASE_D', 'FASE_E'].
 * Maps Fase B (SD) -> FASE_C and Fase F (SMA) -> FASE_E safely for cloud storage.
 */
export function toCloudFase(fase: CurriculumFase): 'FASE_C' | 'FASE_D' | 'FASE_E' {
  if (fase === 'FASE_B' || fase === 'FASE_C') return 'FASE_C';
  if (fase === 'FASE_D') return 'FASE_D';
  return 'FASE_E';
}

export interface AtpProgressStat {
  item: CpAtpItem;
  completedCount: number;
  totalCount: number;
  percent: number;
  statusLabel: 'Belum Mulai' | 'Sedang Berproses' | 'Tercapai';
}

export function computeCpAtpProgress(
  progress: UserProgress,
  faseFilter?: CurriculumFase
): AtpProgressStat[] {
  const items = faseFilter
    ? CP_ATP_ITEMS.filter((item) => item.fase === faseFilter)
    : CP_ATP_ITEMS;

  return items.map((item) => {
    const completedCount = item.mappedLevelIds.filter((id) =>
      Boolean(progress.completedLevels[id])
    ).length;
    const totalCount = item.mappedLevelIds.length;
    const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const statusLabel: AtpProgressStat['statusLabel'] =
      completedCount === 0
        ? 'Belum Mulai'
        : completedCount >= totalCount
        ? 'Tercapai'
        : 'Sedang Berproses';

    return {
      item,
      completedCount,
      totalCount,
      percent,
      statusLabel,
    };
  });
}
