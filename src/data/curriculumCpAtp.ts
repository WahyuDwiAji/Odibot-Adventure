import { ALL_LEVELS } from './levels';
import { EducationStage, LevelDefinition, UserProgress } from '../types/game';

/**
 * Kurikulum Merdeka Koding & Kecerdasan Artifisial (KA):
 * - SD / MI: HANYA Fase C (Kelas 5 & 6 SD)
 * - SMP / MTs: Fase D (Kelas 7–9 SMP)
 * - SMA / SMK / MA: Fase E (Kelas 10) & Fase F (Kelas 11–12)
 */
export type CurriculumFase = 'FASE_C' | 'FASE_D' | 'FASE_E' | 'FASE_F';

export const ALL_CURRICULUM_FASES: CurriculumFase[] = [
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
    gradeRange: 'Kelas 5–6 SD',
    faseLabel: 'Fase C',
    phases: ['FASE_C'],
    accentHex: '#10B981',
    tagline: 'Runtunan, Variabel, Loop For/While & Agen Sensor KA',
    description:
      'Sesuai Kurikulum Merdeka, mata pelajaran Koding & KA jenjang SD dimulai pada Fase C (Kelas 5–6): meliputi runtunan langkah, variabel baterai, saklar biner, perulangan efisien, pengenalan daftar/fungsi dasar, mendorong peti, serta agen sensor warna.',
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
      'Memperdalam berpikir komputasional SMP Fase D (Kelas 7–9): struktur data List/Array berindeks, dekomposisi subrutin modular F1 & F2, sensor ganda, portal koordinat, serta laboratorium debugging kode.',
    defaultLevelId: 'lvl-2-7',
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
      'Menantang siswa SMA/SMK pada Fase E (Kelas 10) dan Fase F (Kelas 11–12): transisi teks Python 3, array 2D, gerbang logika majemuk AND/OR/NOT, pohon keputusan KA, serta ekspedisi pathfinding arena 12×8.',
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
  FASE_C: {
    fase: 'FASE_C',
    stage: 'SD',
    label: 'Fase C',
    shortLabel: 'Fase C (SD 5–6)',
    jenjang: 'SD / MI Kelas 5–6',
    fokus: 'Berpikir Komputasional, Literasi Digital, & Literasi-Etika KA Dasar',
    cpUmum:
      'Sesuai CP Koding & Kecerdasan Artifisial (KKA) Fase C SD/MI Kelas 5–6: peserta didik mampu memahami permasalahan sederhana dalam kehidupan sehari-hari dan menyelesaikannya dengan berpikir komputasional (dekomposisi, pola, abstraksi, algoritma runtunan dan loop For/While), mengelola data/antrean daftar terurut & variabel baterai/saklar, serta memahami cara kerja agen KA berbasis sensor warna/halangan, aturan Jika–Maka, dan kualitas input data ("Garbage In, Garbage Out").',
  },
  FASE_D: {
    fase: 'FASE_D',
    stage: 'SMP',
    label: 'Fase D',
    shortLabel: 'Fase D (SMP 7–9)',
    jenjang: 'SMP / MTs Kelas 7–9',
    fokus: 'Algoritma & Pemrograman Modular, Analisis Data, Literasi & Etika KA',
    cpUmum:
      'Sesuai CP Koding & Kecerdasan Artifisial (KKA) Fase D SMP/MTs Kelas 7–9: peserta didik mampu menerapkan berpikir komputasional untuk menghasilkan solusi efisien menggunakan struktur data diskrit (List/Array berindeks & antrean FIFO), dekomposisi subrutin modular F1/F2, percabangan selektif, pengujian & debugging program lewat Trace Table, serta memahami etika, keselamatan (safety guardrail), dan kualitas data input sistem KA.',
  },
  FASE_E: {
    fase: 'FASE_E',
    stage: 'SMA',
    label: 'Fase E',
    shortLabel: 'Fase E (SMA 10)',
    jenjang: 'SMA / SMK / MA Kelas 10',
    fokus: 'Algoritma Python 3, Analisis Data, Logika Boolean & Etika Sistem KA',
    cpUmum:
      'Sesuai CP Koding & Kecerdasan Artifisial (KKA) Fase E SMA/SMK Kelas 10: peserta didik mampu merancang dan menganalisis strategi algoritmik efisien dalam bahasa pemrograman prosedural/teks (Python 3), mengolah array 2D, memadukan operator Boolean majemuk (AND, OR, NOT), serta merancang sistem berbasis KA yang memperhatikan analisis data, keamanan berlapis, dan etika digital.',
  },
  FASE_F: {
    fase: 'FASE_F',
    stage: 'SMA',
    label: 'Fase F',
    shortLabel: 'Fase F (SMA 11–12)',
    jenjang: 'SMA / SMK / MA Kelas 11–12',
    fokus: 'Rekayasa Sistem KA, Pohon Keputusan, Heuristik & Keamanan Siber',
    cpUmum:
      'Sesuai CP Koding & Kecerdasan Artifisial (KKA) Fase F SMA/SMK Kelas 11–12: peserta didik mampu merekayasa solusi otonom berskala besar, membangun pohon keputusan bertingkat (Nested Decision Tree), menerapkan heuristik pencarian jalur pada grid 12×8, serta menjamin keandalan, pemulihan daya (fault tolerance), keamanan firewall, dan audit profesional sistem KA.',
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
  // JENJANG SD / MI — HANYA FASE C (Kelas 5–6 SD) — 50 Misi
  // =========================================================================
  {
    code: 'ATP-C.1',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 5 SD',
    elemen: 'Berpikir Komputasional: Runtunan, Elevasi & Saklar (10 Misi)',
    cpSummary:
      'Menyusun algoritma sekuensial (Maju, Belok, Lompat Elevasi), mengaktifkan saklar biner, mendorong peti pengaman, dan memperbaiki bug arah belok.',
    tujuanPembelajaran:
      'Peserta didik kelas 5 SD mampu merangkai instruksi terurut melewati rintangan ketinggian dan membuka gerbang laser memakai saklar.',
    indikatorKetercapaian: [
      'Menyusun urutan instruksi Maju, Belok Kiri/Kanan, Ambil Kristal, dan Lompat dengan tepat.',
      'Mengaktifkan saklar biner untuk memadamkan rintangan laser serta memperbaiki bug arah belok.',
    ],
    recommendedSectorId: 'zone-1',
    mappedLevelIds: [
      'lvl-1-1',
      'lvl-1-2',
      'lvl-1-3',
      'lvl-1-4',
      'lvl-1-5',
      'lvl-1-11',
      'lvl-1-12',
      'lvl-1-13',
      'lvl-1-14',
      'dbg-1',
    ],
    konsepKunci: ['Runtunan (Sequence)', 'Lompat Elevasi', 'Saklar Biner'],
    quizId: 'quiz-zone-1',
  },
  {
    code: 'ATP-C.2',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Variabel Memori, Pengisian Daya & Validasi Urutan (9 Misi)',
    cpSummary:
      'Melacak mutasi variabel (baterai, kristal, saklar ganda), memanfaatkan Pad Charger energi, dan menertibkan urutan ambil sebelum turun tebing.',
    tujuanPembelajaran:
      'Peserta didik mampu membaca mutasi nilai variabel memori RAM serta mengelola anggaran baterai secara cermat.',
    indikatorKetercapaian: [
      'Menghitung sisa variabel baterai di setiap langkah pergerakan serta mengisi ulang di Charger.',
      'Mengoordinasikan dua saklar pengaman dan memperbaiki urutan pengambilan kristal yang terlewat.',
    ],
    recommendedSectorId: 'zone-1',
    mappedLevelIds: [
      'lvl-1-6',
      'lvl-1-7',
      'lvl-1-8',
      'lvl-1-9',
      'lvl-1-10',
      'lvl-1-15',
      'lvl-1-16',
      'lvl-1-17',
      'dbg-3',
    ],
    konsepKunci: ['Variabel Memori', 'Anggaran Baterai', 'Validasi Urutan'],
    quizId: 'quiz-zone-1',
  },
  {
    code: 'ATP-C.3',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Algoritma & Pemrograman: Perulangan For/While & DRY (11 Misi)',
    cpSummary:
      'Menemukan pola berulang (persegi, zig-zag, anak tangga, patroli baterai) dan menyederhanakannya dengan blok Ulangi (For/While) serta memperbaiki loop berlebih.',
    tujuanPembelajaran:
      'Peserta didik mampu mengganti perintah berulang dengan loop efisien (prinsip DRY) dan memperbaiki kesalahan jumlah hitungan loop.',
    indikatorKetercapaian: [
      'Mengenali pola gerak identik pada lintasan persegi, zig-zag, dan anak tangga bertingkat.',
      'Menghentikan While loop sebelum baterai habis serta memperbaiki bug Off-by-One.',
    ],
    recommendedSectorId: 'zone-2',
    mappedLevelIds: [
      'lvl-2-1',
      'lvl-2-2',
      'lvl-2-3',
      'lvl-2-4',
      'lvl-2-5',
      'lvl-2-6',
      'lvl-2-11',
      'lvl-2-12',
      'lvl-2-13',
      'lvl-2-14',
      'dbg-2',
    ],
    konsepKunci: ['For Loop & Pola', 'While Sederhana', 'Debug Loop'],
    quizId: 'quiz-zone-2',
  },
  {
    code: 'ATP-C.4',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 6 SD',
    elemen: 'Literasi Digital & Data: Antrean Daftar & Sub-Langkah F1 (8 Misi)',
    cpSummary:
      'Mengelola antrean daftar perintah terurut sederhana (List dasar), memadukan daftar rute dengan Loop, serta merangkum pola kecil menjadi sub-langkah fungsi F1.',
    tujuanPembelajaran:
      'Peserta didik kelas 6 SD mampu mengeksekusi daftar antrean data terurut dan memanggil sub-langkah F1 untuk pola simetris.',
    indikatorKetercapaian: [
      'Menjalankan urutan instruksi dari daftar memori dan mengulangnya dengan blok Loop.',
      'Merangkum langkah berulang ke dalam fungsi F1 sederhana untuk efisiensi program.',
    ],
    recommendedSectorId: 'zone-3',
    mappedLevelIds: [
      'lvl-3-1',
      'lvl-3-2',
      'lvl-3-11',
      'lvl-3-12',
      'lvl-4-1',
      'lvl-4-2',
      'lvl-4-11',
      'lvl-4-12',
    ],
    konsepKunci: ['Antrean Daftar Data', 'Sub-Langkah F1', 'Efisiensi Blok'],
    quizId: 'quiz-zone-3',
  },
  {
    code: 'ATP-C.5',
    stage: 'SD',
    fase: 'FASE_C',
    jenjang: 'Kelas 6 SD',
    elemen: 'Literasi & Etika KA: Agen Sensor, Logistik Peti & Audit Input (12 Misi)',
    cpSummary:
      'Memahami cara kerja agen cerdas membaca sensor warna/halangan untuk aturan Jika–Maka, mendorong peti jembatan, serta mengaudit kesalahan input aturan agen KA.',
    tujuanPembelajaran:
      'Peserta didik kelas 6 SD mampu memprogram respon agen Odibot berbasis sensor, memecahkan tantangan dorong peti, dan memperbaiki kesalahan input aturan.',
    indikatorKetercapaian: [
      'Membedakan input sensor (ubin biru/kuning/halangan) dengan aksi output Jika–Maka.',
      'Mendorong peti untuk menekan saklar atau menjembatani celah serta mengaudit aturan agen KA yang keliru.',
    ],
    recommendedSectorId: 'zone-5',
    mappedLevelIds: [
      'lvl-5-1',
      'lvl-5-2',
      'lvl-5-3',
      'lvl-5-11',
      'lvl-5-15',
      'lvl-5-16',
      'lvl-5-17',
      'lvl-7-1',
      'lvl-7-2',
      'lvl-7-7',
      'dbg-6',
      'dbg-11',
    ],
    konsepKunci: ['Agen Sensor KA', 'Aturan Jika–Maka', 'Audit Input KA'],
    quizId: 'quiz-zone-5',
  },

  // =========================================================================
  // JENJANG SMP / MTs — FASE D (Kelas 7–9) — 50 Misi
  // =========================================================================
  {
    code: 'ATP-D.1',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Berpikir Komputasional & Data: List/Array & Iterasi Matriks (12 Misi)',
    cpSummary:
      'Memanfaatkan struktur data linier (List/Array berindeks 0), sinkronisasi dua array rute, antrean FIFO, serta iterasi matriks zig-zag dan saklar interlock.',
    tujuanPembelajaran:
      'Peserta didik SMP mampu mengolah antrean instruksi List/Array berurutan, menggabungkannya dengan loop bersyarat, dan melakukan traversal matriks.',
    indikatorKetercapaian: [
      'Mengelola indeks List, sinkronisasi dua array, dan antrean FIFO lintas tebing dengan efisien.',
      'Mengombinasikan loop matriks huruf S, spiral konsentris, dan interlock saklar Boolean.',
    ],
    recommendedSectorId: 'zone-3',
    mappedLevelIds: [
      'lvl-2-7',
      'lvl-2-8',
      'lvl-2-9',
      'lvl-2-15',
      'lvl-2-16',
      'lvl-3-3',
      'lvl-3-4',
      'lvl-3-5',
      'lvl-3-6',
      'lvl-3-8',
      'lvl-3-13',
      'lvl-3-14',
    ],
    konsepKunci: ['List / Array', 'Sinkronisasi Pipeline', 'Loop Multi-Sumbu'],
    quizId: 'quiz-zone-3',
  },
  {
    code: 'ATP-D.2',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Algoritma & Pemrograman Modular: Subrutin F1/F2 (10 Misi)',
    cpSummary:
      'Memecah persoalan navigasi kompleks menjadi sub-masalah, merangkumnya ke fungsi modular F1 dan F2, termasuk komposisi F1 memanggil F2 (Nested Calls).',
    tujuanPembelajaran:
      'Peserta didik mampu merancang dua prosedur modular F1 dan F2 serta merefaktorisasi kode monolitik menjadi arsitektur fungsi yang bersih.',
    indikatorKetercapaian: [
      'Mendekomposisi pola lintasan tangga, saklar, dan pangkalan kembar ke modul F1 dan F2.',
      'Menerapkan panggilan fungsi bersarang (F1 memanggil F2) untuk menekan redundansi kode.',
    ],
    recommendedSectorId: 'zone-4',
    mappedLevelIds: [
      'lvl-4-3',
      'lvl-4-4',
      'lvl-4-5',
      'lvl-4-6',
      'lvl-4-7',
      'lvl-4-13',
      'lvl-4-14',
      'lvl-4-15',
      'lvl-4-16',
      'lvl-4-17',
    ],
    konsepKunci: ['Dekomposisi', 'Subrutin F1 / F2', 'Hierarki Fungsi'],
    quizId: 'quiz-zone-4',
  },
  {
    code: 'ATP-D.3',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Percabangan Selektif, Dual Sensor & Portal Koordinat (12 Misi)',
    cpSummary:
      'Mengendalikan alur program dengan sensor ganda biru/kuning, cabang If–Else adaptif, teleportasi relai portal ganda, peti aktuator, dan pad Charger.',
    tujuanPembelajaran:
      'Peserta didik mampu menerapkan percabangan multi-kondisi (If-Else) serta merencanakan rute portal koordinat dan manajemen energi.',
    indikatorKetercapaian: [
      'Menggunakan sensor spektrum ganda serta sensor dinding otomatis berbasis If–Else.',
      'Merancang perpindahan melalui relai portal ganda, dorong peti saklar, dan pad Charger.',
    ],
    recommendedSectorId: 'zone-5',
    mappedLevelIds: [
      'lvl-5-4',
      'lvl-5-5',
      'lvl-5-6',
      'lvl-5-12',
      'lvl-5-18',
      'lvl-5-19',
      'lvl-5-20',
      'lvl-7-3',
      'lvl-7-4',
      'lvl-7-8',
      'lvl-7-9',
      'lvl-7-10',
    ],
    konsepKunci: ['Dual Sensor If-Else', 'Relai Portal', 'Pad Charger'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-D.4',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Literasi, Etika & Kualitas Input Data KA (8 Misi)',
    cpSummary:
      'Menerapkan etika & safety guardrail pada agen cerdas, mengklasifikasi sinyal sensor valid vs anomali, serta mengaudit bias/kesalahan pelabelan aturan KA.',
    tujuanPembelajaran:
      'Peserta didik SMP memahami pentingnya kualitas input data, pagar keselamatan (safety guardrail), dan audit bias aturan pada sistem Kecerdasan Artifisial.',
    indikatorKetercapaian: [
      'Memasang pemeriksaan keselamatan (baterai/saklar) sebelum agen KA memasuki area berisiko.',
      'Memperbaiki bias aturan sensor dan memvalidasi prasyarat sebelum pemrosesan portal.',
    ],
    recommendedSectorId: 'zone-ai',
    mappedLevelIds: [
      'lvl-5-21',
      'lvl-5-22',
      'lvl-5-23',
      'lvl-7-11',
      'lvl-7-12',
      'lvl-7-13',
      'lvl-7-14',
      'dbg-12',
    ],
    konsepKunci: ['Safety Guardrail KA', 'Kualitas Input Data', 'Audit Bias Sensor'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-D.5',
    stage: 'SMP',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Pengujian Program, Trace Table & Debugging Siber (8 Misi)',
    cpSummary:
      'Menelusuri alur eksekusi step-by-step, memasang breakpoint, serta memperbaiki bug regresi subrutin, antrean list bergeser, batas While, dan infinite loop.',
    tujuanPembelajaran:
      'Peserta didik mampu membaca trace inspektor memori RAM dan memperbaiki bug pada definisi subrutin, antrean list, maupun kondisi While.',
    indikatorKetercapaian: [
      'Menggunakan Step / Breakpoint Debugger untuk melacak kesalahan orientasi di dalam F1/F2.',
      'Memperbaiki batas kondisi While (Off-by-One), infinite loop, serta pra-kondisi list/peti.',
    ],
    recommendedSectorId: 'zone-debug',
    mappedLevelIds: [
      'dbg-4',
      'dbg-5',
      'dbg-7',
      'dbg-9',
      'dbg-13',
      'dbg-14',
      'dbg-15',
      'dbg-16',
    ],
    konsepKunci: ['Trace Table', 'Breakpoint Debugger', 'Patch Subrutin & While'],
    quizId: 'quiz-zone-6',
  },

  // =========================================================================
  // JENJANG SMA / SMK / MA — FASE E (Kelas 10: 25 Misi) & FASE F (Kelas 11–12: 25 Misi) = 50 Misi
  // =========================================================================
  {
    code: 'ATP-E.1',
    stage: 'SMA',
    fase: 'FASE_E',
    jenjang: 'Kelas 10 SMA/SMK',
    elemen: 'Algoritma Efisien, Array 2D & Transisi Python 3 (10 Misi)',
    cpSummary:
      'Merancang algoritma sapuan matriks bersarang, traversal Array 2D dengan bounds check, integrasi List + Subrutin F1/F2, dan rotasi 4 kuadran simetris.',
    tujuanPembelajaran:
      'Peserta didik SMA/SMK Kelas 10 mampu menyusun algoritma Python 3 efisien yang memadukan struktur data 2D dengan arsitektur subrutin F1/F2.',
    indikatorKetercapaian: [
      'Menggunakan loop bersarang dan sintaks Python 3 (def, for, if/else) pada grid 2D.',
      'Mencegah Array Index Out of Bounds serta merotasi fungsi modular pada 4 sudut simetris.',
    ],
    recommendedSectorId: 'zone-3',
    mappedLevelIds: [
      'lvl-2-10',
      'lvl-3-7',
      'lvl-3-9',
      'lvl-3-10',
      'lvl-3-15',
      'lvl-3-16',
      'lvl-4-8',
      'lvl-4-9',
      'lvl-4-18',
      'lvl-4-19',
    ],
    konsepKunci: ['Python 3 Teks', 'Array 2D & Bounds Check', 'Rotasi Modular 4 Kuadran'],
    quizId: 'quiz-zone-3',
  },
  {
    code: 'ATP-E.2',
    stage: 'SMA',
    fase: 'FASE_E',
    jenjang: 'Kelas 10 SMA/SMK',
    elemen: 'Logika Boolean Majemuk (AND/OR/NOT) & Forensik Kondisi (9 Misi)',
    cpSummary:
      'Mengombinasikan operator logika AND, OR, dan NOT pada sensor, evaluasi state variabel baterai dinamis, serta mengaudit kondisi negasi Boolean terbalik.',
    tujuanPembelajaran:
      'Peserta didik mampu mengevaluasi gerbang logika majemuk AND/OR/NOT, protokol bypass tebing multi-arah, serta memperbaiki negasi Boolean yang keliru.',
    indikatorKetercapaian: [
      'Menggabungkan kondisi sensor warna dan ambang batas variabel dalam gerbang AND, OR, dan NOT.',
      'Mendiagnosis bug kondisi Boolean terbalik (Inverted Condition) pada skrip kontrol.',
    ],
    recommendedSectorId: 'zone-5',
    mappedLevelIds: [
      'lvl-5-7',
      'lvl-5-8',
      'lvl-5-9',
      'lvl-5-13',
      'lvl-5-24',
      'lvl-5-25',
      'lvl-5-26',
      'dbg-8',
      'dbg-17',
    ],
    konsepKunci: ['Gerbang AND/OR/NOT', 'State Threshold', 'Audit Negasi Boolean'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-E.3',
    stage: 'SMA',
    fase: 'FASE_E',
    jenjang: 'Kelas 10 SMA/SMK',
    elemen: 'Literasi Digital, Analisis Data, Etika & Desain Sistem KA (6 Misi)',
    cpSummary:
      'Menganalisis dataset energi secara dinamis, merancang alur sistem transport multi-tahap (Input–Process–Output), keamanan berlapis portal, dan audit AND/OR.',
    tujuanPembelajaran:
      'Peserta didik Kelas 10 SMA/SMK mampu memodelkan sistem cerdas terintegrasi berbasis analisis data ambang baterai, etika keselamatan laser, dan debugging kontradiksi logika.',
    indikatorKetercapaian: [
      'Mengevaluasi ambang kuota baterai dinamis dan merancang alur multi-tahap peti-saklar-portal.',
      'Mengidentifikasi dan memperbaiki kontradiksi logika (AND vs OR) pada aturan agen KA.',
    ],
    recommendedSectorId: 'zone-ai',
    mappedLevelIds: [
      'lvl-7-15',
      'lvl-7-16',
      'lvl-7-17',
      'lvl-7-18',
      'lvl-7-19',
      'dbg-18',
    ],
    konsepKunci: ['Analisis Kuota Data', 'Keamanan Berlapis', 'Audit AND vs OR'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-F.1',
    stage: 'SMA',
    fase: 'FASE_F',
    jenjang: 'Kelas 11–12 SMA/SMK',
    elemen: 'Rekayasa Pohon Keputusan KA, IoT & Arsitektur Sistem (10 Misi)',
    cpSummary:
      'Membangun pohon keputusan bertingkat (Nested Decision Tree), orkestrasi aktuator IoT, agen otonom hibrid, serta mengaudit regresi urutan decision tree.',
    tujuanPembelajaran:
      'Peserta didik mampu merekayasa sistem kontrol otonom dengan pohon keputusan majemuk, arsitektur IoT, dan menyelesaikan audit crash dump tingkat Master.',
    indikatorKetercapaian: [
      'Merancang Nested Decision Tree serta mengoordinasikan aktuator IoT peti-saklar pada elevasi 3D.',
      'Mengaudit prioritas evaluasi kondisi pada pohon keputusan KA dan crash dump tingkat Master.',
    ],
    recommendedSectorId: 'zone-ai',
    mappedLevelIds: [
      'lvl-4-10',
      'lvl-5-10',
      'lvl-5-14',
      'lvl-5-27',
      'lvl-7-5',
      'lvl-7-6',
      'lvl-7-20',
      'lvl-7-21',
      'dbg-10',
      'dbg-19',
    ],
    konsepKunci: ['Nested Decision Tree', 'Otomasi IoT', 'Audit Regresi KA'],
    quizId: 'quiz-zone-6',
  },
  {
    code: 'ATP-F.2',
    stage: 'SMA',
    fase: 'FASE_F',
    jenjang: 'Kelas 11–12 SMA/SMK',
    elemen: 'Heuristik Pathfinding (BFS/A*) & Ekspedisi Skala 12×8 (10 Misi)',
    cpSummary:
      'Menyusun strategi pencarian jalur optimal di arena raksasa hingga 12×8 dengan manajemen energi Charger, jembatan kuantum event-driven, EMP, dan portal ganda.',
    tujuanPembelajaran:
      'Peserta didik mampu menerapkan pemikiran heuristik pencarian jalur dan menangani anomali dinamis pada arena skala penuh 12×8.',
    indikatorKetercapaian: [
      'Menavigasi koridor dan labirin besar (10×6 s.d. 12×8) dengan anggaran blok efisien.',
      'Mengintegrasikan pengisian daya, event Jembatan Kuantum, dan dual-portal secara optimal.',
    ],
    recommendedSectorId: 'zone-expedition',
    mappedLevelIds: [
      'lvl-8-1',
      'lvl-8-2',
      'lvl-8-3',
      'lvl-8-4',
      'lvl-8-5',
      'lvl-8-6',
      'lvl-8-7',
      'lvl-8-8',
      'lvl-8-9',
      'lvl-8-10',
    ],
    konsepKunci: ['Pathfinding A* & BFS', 'Event-Driven Grid 12×8', 'Dual-Portal Heuristik'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-F.3',
    stage: 'SMA',
    fase: 'FASE_F',
    jenjang: 'Kelas 11–12 SMA/SMK',
    elemen: 'Keamanan Siber, Keandalan Sistem & Etika Profesional KA (5 Misi)',
    cpSummary:
      'Menerapkan protokol firewall EMP, fault tolerance pemulihan energi darurat, agen reaktif zero-crash, serta forensik deadlock portal-saklar dan audit integrasi.',
    tujuanPembelajaran:
      'Peserta didik Fase F mampu merancang sistem otonom yang aman secara siber, tangguh terhadap kegagalan energi (fault tolerance), dan bebas race condition/deadlock.',
    indikatorKetercapaian: [
      'Mengamankan jalur firewall EMP, memulihkan daya darurat, dan menggeneralisasi kebijakan zero-crash.',
      'Mendiagnosis deadlock urutan portal vs saklar serta menuntaskan audit integrasi end-to-end.',
    ],
    recommendedSectorId: 'zone-expedition',
    mappedLevelIds: [
      'lvl-8-11',
      'lvl-8-12',
      'lvl-8-13',
      'dbg-20',
      'dbg-21',
    ],
    konsepKunci: ['Firewall EMP', 'Fault Tolerance', 'Forensik Deadlock'],
    quizId: 'quiz-zone-6',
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
  cpSummary: 'Menerapkan pemikiran komputasional Fase C.',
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
 * Maps Fase F (SMA) -> FASE_E safely for cloud storage.
 */
export function toCloudFase(fase: CurriculumFase): 'FASE_C' | 'FASE_D' | 'FASE_E' {
  if (fase === 'FASE_C') return 'FASE_C';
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
