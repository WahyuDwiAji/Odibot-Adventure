import { UserProgress } from '../types/game';

export type CurriculumFase = 'FASE_C' | 'FASE_D' | 'FASE_E';

export interface CpAtpItem {
  code: string;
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

export const CURRICULUM_FASE_META: Record<
  CurriculumFase,
  {
    label: string;
    jenjang: string;
    fokus: string;
    cpUmum: string;
  }
> = {
  FASE_C: {
    label: 'Fase C',
    jenjang: 'SD / MI Kelas 5–6',
    fokus: 'Berpikir Komputasional Dasar, Runtunan, & Pola Iterasi',
    cpUmum:
      'Peserta didik mampu memahami permasalahan sederhana dalam kehidupan sehari-hari, menerapkan pemikiran komputasional untuk menyusun instruksi terurut (algoritma), mengenali pola berulang, serta mengenal cara kerja perangkat digital dan agen cerdas berbasis aturan sederhana.',
  },
  FASE_D: {
    label: 'Fase D',
    jenjang: 'SMP / MTs Kelas 7–9',
    fokus: 'Struktur Data, Dekomposisi Fungsi, Percabangan Sensor, & Debugging',
    cpUmum:
      'Peserta didik mampu menerapkan berpikir komputasional untuk menghasilkan beberapa solusi persoalan menggunakan struktur data diskrit (list/array), fungsi modular, logika percabangan dan perulangan bersyarat, serta menelusuri alur eksekusi dan memperbaiki kesalahan program (debugging).',
  },
  FASE_E: {
    label: 'Fase E',
    jenjang: 'SMA / SMK / MA Kelas 10',
    fokus: 'Algoritma Lanjutan, Transisi Pemrograman Teks Python, & Sistem KA',
    cpUmum:
      'Peserta didik mampu merancang dan menganalisis strategi algoritmik yang efisien dalam bahasa pemrograman prosedural/teks (Python), mengintegrasikan struktur kontrol majemuk (AND/OR/NOT), serta memahami representasi keputusan dan pencarian jalur pada sistem Kecerdasan Artifisial.',
  },
};

export const CP_ATP_ITEMS: CpAtpItem[] = [
  {
    code: 'ATP-C.1',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Berpikir Komputasional (BK)',
    cpSummary:
      'Menyusun langkah terurut (algoritma sekuensial) dan memahami perubahan nilai memori sederhana.',
    tujuanPembelajaran:
      'Peserta didik mampu merangkai instruksi gerak robot secara berurutan serta membaca perubahan state variabel baterai dan kristal.',
    indikatorKetercapaian: [
      'Menyusun minimal 3–6 instruksi sekuensial tanpa menabrak jurang/tebing.',
      'Menjelaskan mutasi nilai variabel baterai saat robot melangkah.',
    ],
    recommendedSectorId: 'zone-1',
    mappedLevelIds: ['lvl-1-1', 'lvl-1-2', 'lvl-1-3', 'lvl-1-4', 'lvl-1-5'],
    konsepKunci: ['Runtunan (Sequence)', 'Variabel RAM', 'State Mutation'],
    quizId: 'quiz-zone-1',
  },
  {
    code: 'ATP-C.2',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Algoritma & Pemrograman Visual',
    cpSummary:
      'Mengidentifikasi pola berulang dan menyederhanakan instruksi menggunakan perulangan (Loop).',
    tujuanPembelajaran:
      'Peserta didik mampu mengganti langkah berulang dengan blok Ulangi (For Loop) sesuai prinsip efisiensi (DRY).',
    indikatorKetercapaian: [
      'Mengidentifikasi pola langkah berulang pada lintasan arena.',
      'Mengoptimalkan jumlah blok agar memenuhi target 3 bintang.',
    ],
    recommendedSectorId: 'zone-2',
    mappedLevelIds: ['lvl-2-1', 'lvl-2-2', 'lvl-2-3', 'lvl-2-4', 'lvl-2-5'],
    konsepKunci: ['Pengenalan Pola', 'For Loop', 'Efisiensi Blok'],
    quizId: 'quiz-zone-2',
  },
  {
    code: 'ATP-C.3',
    fase: 'FASE_C',
    jenjang: 'Kelas 5–6 SD',
    elemen: 'Literasi & Etika Kecerdasan Artifisial (KA)',
    cpSummary:
      'Mengenal cara kerja agen cerdas membaca sinyal warna/rintangan lingkungan untuk mengambil keputusan.',
    tujuanPembelajaran:
      'Peserta didik mampu menyimulasikan respon agen otonom (Odibot) berdasarkan masukan sensor warna ubin serta mekanika objek peti.',
    indikatorKetercapaian: [
      'Membedakan input sensor lingkungan (ubin biru/kuning) dan aksi output.',
      'Menerapkan aturan Jika–Maka (If-Else) dan interaksi peti logistik.',
    ],
    recommendedSectorId: 'zone-ai',
    mappedLevelIds: ['lvl-5-1', 'lvl-5-2', 'lvl-7-1', 'lvl-7-2'],
    konsepKunci: ['Sensor Agen Cerdas', 'Aturan Jika-Maka', 'Interaksi Objek'],
    quizId: 'quiz-zone-5',
  },
  {
    code: 'ATP-D.1',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Analisis Data & Struktur Informasi',
    cpSummary:
      'Memanfaatkan struktur data linier (List/Array) dan kondisi perulangan dinamis (While Loop).',
    tujuanPembelajaran:
      'Peserta didik mampu mengeksekusi antrean instruksi dalam List berindeks serta mengontrol loop dengan syarat variabel.',
    indikatorKetercapaian: [
      'Memahami pengindeksan mulai dari nol (Zero-Based Indexing) dan traversal list.',
      'Menghindari infinite loop dengan memutasi variabel kondisi di dalam While Loop.',
    ],
    recommendedSectorId: 'zone-3',
    mappedLevelIds: [
      'lvl-2-6',
      'lvl-2-8',
      'lvl-3-1',
      'lvl-3-2',
      'lvl-3-3',
      'lvl-3-4',
      'lvl-3-5',
    ],
    konsepKunci: ['List / Array', 'Zero-Based Indexing', 'While Loop'],
    quizId: 'quiz-zone-3',
  },
  {
    code: 'ATP-D.2',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Dekomposisi & Pemrograman Modular',
    cpSummary:
      'Memecah persoalan kompleks menjadi sub-masalah dan merangkumnya ke dalam fungsi (F1/F2).',
    tujuanPembelajaran:
      'Peserta didik mampu merancang prosedur modular F1/F2 yang dapat dipanggil berulang kali dari program utama.',
    indikatorKetercapaian: [
      'Mendekomposisi pola lintasan rumit menjadi fungsi F1 dan F2.',
      'Menghindari rekursi tak terbatas saat memanggil subrutin.',
    ],
    recommendedSectorId: 'zone-4',
    mappedLevelIds: ['lvl-4-1', 'lvl-4-2', 'lvl-4-3', 'lvl-4-4', 'lvl-4-5', 'lvl-4-6'],
    konsepKunci: ['Dekomposisi', 'Abstraksi Prosedur', 'Fungsi Modular F1/F2'],
    quizId: 'quiz-zone-4',
  },
  {
    code: 'ATP-D.3',
    fase: 'FASE_D',
    jenjang: 'Kelas 7–9 SMP',
    elemen: 'Pengujian & Debugging Kode',
    cpSummary:
      'Menelusuri alur eksekusi program (trace table), memasang breakpoint, serta menemukan dan memperbaiki bug logika.',
    tujuanPembelajaran:
      'Peserta didik mampu membaca log inspektor memori RAM, memasang breakpoint debugger, dan memperbaiki kesalahan Off-by-One atau salah arah belok.',
    indikatorKetercapaian: [
      'Menggunakan mode Langkah demi Langkah (Step / Step Back) & Breakpoint untuk melacak baris error.',
      'Memperbaiki minimal 5 kasus debugging pada Sektor Forensik.',
    ],
    recommendedSectorId: 'zone-debug',
    mappedLevelIds: ['dbg-1', 'dbg-2', 'dbg-3', 'dbg-4', 'dbg-5'],
    konsepKunci: ['Trace Table', 'Breakpoint Debugger', 'Off-by-One Error'],
    quizId: 'quiz-zone-6',
  },
  {
    code: 'ATP-E.1',
    fase: 'FASE_E',
    jenjang: 'Kelas 10 SMA/SMK',
    elemen: 'Pemrograman Teks & Algoritma Efisien',
    cpSummary:
      'Menerjemahkan rancangan algoritma visual menjadi sintaks bahasa pemrograman teks (Python 3) yang valid.',
    tujuanPembelajaran:
      'Peserta didik mampu menulis, menyunting, dan mengeksekusi kode Python 3 (def, for, while, if/else, and/or) pada arena simulasi.',
    indikatorKetercapaian: [
      'Menggunakan indentasi blok Python 3 dengan benar tanpa galat sintaks.',
      'Menyelesaikan misi kompleks termasuk manajemen charger dan portal koordinat.',
    ],
    recommendedSectorId: 'zone-4',
    mappedLevelIds: ['lvl-4-7', 'lvl-4-8', 'lvl-4-9', 'lvl-4-10', 'lvl-7-3', 'lvl-7-4'],
    konsepKunci: ['Sintaks Python 3', 'Modular Function', 'Resource Budget'],
    quizId: 'quiz-zone-4',
  },
  {
    code: 'ATP-E.2',
    fase: 'FASE_E',
    jenjang: 'Kelas 10 SMA/SMK',
    elemen: 'Logika Boolean, Pencarian Jalur, & Pohon Keputusan KA',
    cpSummary:
      'Membangun pohon keputusan cerdas menggunakan operator logika majemuk (AND/OR/NOT) dan memahami heuristik pencarian jalur KA (BFS vs A*).',
    tujuanPembelajaran:
      'Peserta didik mampu merancang logika navigasi otonom dengan gerbang logika AND/OR, serta bereksperimen dengan pencarian jalur A* dan klasifikasi berbasis aturan di Lab KA.',
    indikatorKetercapaian: [
      'Menerapkan gerbang logika AND, OR, dan negasi (NOT) pada sensor multi-kondisi.',
      'Menyelesaikan tantangan Sektor 7 (Otonom) & Sektor Logika tingkat lanjut.',
    ],
    recommendedSectorId: 'zone-ai',
    mappedLevelIds: [
      'lvl-5-10',
      'lvl-5-14',
      'lvl-7-5',
      'lvl-7-6',
      'lvl-8-1',
      'lvl-8-2',
      'lvl-8-3',
      'lvl-8-4',
      'lvl-8-5',
      'lvl-8-6',
      'dbg-8',
      'dbg-10',
    ],
    konsepKunci: ['Boolean AND/OR/NOT', 'Pathfinding A* & BFS', 'Decision Tree KA'],
    quizId: 'quiz-zone-5',
  },
];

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
    const completedCount = item.mappedLevelIds.filter(
      (id) => Boolean(progress.completedLevels[id])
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
