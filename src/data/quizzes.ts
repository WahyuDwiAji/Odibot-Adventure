export interface QuizQuestion {
  id: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ConceptQuiz {
  id: string;
  zoneId: string;
  title: string;
  subtitle: string;
  fase: 'FASE_C' | 'FASE_D' | 'FASE_E';
  questions: QuizQuestion[];
}

export const CONCEPT_QUIZZES: ConceptQuiz[] = [
  {
    id: 'quiz-zone-1',
    zoneId: 'zone-1',
    title: 'Kuis Konsep Sektor 1: Runtunan & Memori RAM',
    subtitle: 'Uji pemahaman urutan instruksi sekuensial dan mutasi variabel.',
    fase: 'FASE_C',
    questions: [
      {
        id: 'q1-1',
        prompt: 'Jika baterai awal bernilai 6 lalu Odibot mengeksekusi 2 kali robot.maju() dan 1 kali robot.putar_kanan(), berapa nilai variabel baterai sekarang?',
        codeSnippet: 'baterai = 6\nrobot.maju()\nrobot.putar_kanan()\nrobot.maju()',
        options: ['5', '4', '3', '6'],
        correctIndex: 1,
        explanation: 'Hanya instruksi melangkah maju yang mengurangi baterai -= 1. Putar kanan tidak memakan langkah maju, sehingga 6 - 2 = 4.',
      },
      {
        id: 'q1-2',
        prompt: 'Apa yang terjadi jika blok robot.ambil_kristal() diletakkan SEBELUM robot.maju() menuju ubin yang berisi kristal?',
        options: [
          'Kristal tetap terambil dari jarak jauh',
          'Program error / gagal kompilasi',
          'Kristal gagal diambil karena posisi robot belum berada di atas ubin kristal',
          'Robot melompat otomatis ke kristal',
        ],
        correctIndex: 2,
        explanation: 'Pada eksekusi sekuensial, urutan sangat menentukan! Robot hanya bisa mengambil kristal jika sudah tepat berada di atas ubin tersebut.',
      },
      {
        id: 'q1-3',
        prompt: 'Di dunia komputer, istilah tempat menyimpan angka seperti baterai = 5 disebut...',
        options: ['Looping', 'Variabel (Memori RAM)', 'Recursion', 'Pixel'],
        correctIndex: 1,
        explanation: 'Variabel adalah lokasi penyimpanan bernama di memori RAM yang nilainya dapat dibaca dan diubah selama program berjalan.',
      },
    ],
  },
  {
    id: 'quiz-zone-2',
    zoneId: 'zone-2',
    title: 'Kuis Konsep Sektor 2: Perulangan (For & While)',
    subtitle: 'Uji pemahaman prinsip DRY, range(), dan syarat berhenti loop.',
    fase: 'FASE_C',
    questions: [
      {
        id: 'q2-1',
        prompt: 'Berapa total langkah maju yang dilakukan Odibot pada kode berikut?',
        codeSnippet: 'for i in range(4):\n    robot.maju()\n    robot.ambil_kristal()',
        options: ['2 langkah', '4 langkah', '8 langkah', '1 langkah'],
        correctIndex: 1,
        explanation: 'for i in range(4) mengulang isi blok di dalamnya sebanyak 4 kali (i = 0, 1, 2, 3), sehingga robot.maju() berjalan 4 kali.',
      },
      {
        id: 'q2-2',
        prompt: 'Apa bahaya utama jika variabel baterai TIDAK pernah dikurangi di dalam blok while baterai > 0:?',
        options: [
          'Program menjadi lebih cepat',
          'Infinite loop (perulangan tanpa henti hingga batas sistem)',
          'Variabel baterai otomatis berubah jadi nol',
          'Robot berputar ke kiri terus',
        ],
        correctIndex: 1,
        explanation: 'Jika kondisi while selalu benar dan tidak ada mutasi variabel pemutus, perulangan tidak pernah berhenti (infinite loop).',
      },
      {
        id: 'q2-3',
        prompt: 'Mengapa pemrogram dianjurkan memakai loop daripada menumpuk 10 blok Maju secara manual?',
        options: [
          'Supaya file gambar robot terlihat lebih besar',
          'Prinsip DRY (Don\'t Repeat Yourself): kode lebih ringkas, mudah dibaca, dan hemat blok',
          'Agar robot berjalan mundur',
          'Karena komputer tidak bisa membaca lebih dari 5 baris',
        ],
        correctIndex: 1,
        explanation: 'Prinsip DRY menghindarkan pengulangan kode identik agar program efisien, mudah diperbaiki, dan berpeluang meraih 3 bintang.',
      },
    ],
  },
  {
    id: 'quiz-zone-3',
    zoneId: 'zone-3',
    title: 'Kuis Konsep Sektor 3: Struktur Data List / Array',
    subtitle: 'Uji pemahaman indeks berbasis nol (0-based indexing) dan iterasi antrean.',
    fase: 'FASE_D',
    questions: [
      {
        id: 'q3-1',
        prompt: 'Diberikan daftar_rute = ["MAJU", "KANAN", "LOMPAT", "AMBIL"]. Elemen apakah yang berada pada indeks ke-2?',
        options: ['"MAJU"', '"KANAN"', '"LOMPAT"', '"AMBIL"'],
        correctIndex: 2,
        explanation: 'Pengindeksan array dimulai dari 0: indeks 0 = "MAJU", indeks 1 = "KANAN", indeks 2 = "LOMPAT".',
      },
      {
        id: 'q3-2',
        prompt: 'Apa kegunaan utama struktur data List dibandingkan variabel tunggal biasa?',
        options: [
          'Menyimpan banyak data/perintah berurutan dalam satu wadah bernama',
          'Menghapus seluruh warna di layar',
          'Mengubah jenis kelamin robot',
          'Mempercepat koneksi Wi-Fi',
        ],
        correctIndex: 0,
        explanation: 'List/Array mengelompokkan kumpulan item berurutan sehingga dapat diproses otomatis dengan perulangan for item in list.',
      },
      {
        id: 'q3-3',
        prompt: 'Perintah mana yang dieksekusi pertama kali oleh loop berikut?',
        codeSnippet: 'aksi = ["LOMPAT", "MAJU", "SAKLAR"]\nfor perintah in aksi:\n    robot.lakukan(perintah)',
        options: ['"SAKLAR"', '"MAJU"', '"LOMPAT"', 'Semua sekaligus bersamaan'],
        correctIndex: 2,
        explanation: 'Traversal list membaca elemen dari indeks ke-0 terlebih dahulu, yaitu "LOMPAT".',
      },
    ],
  },
  {
    id: 'quiz-zone-4',
    zoneId: 'zone-4',
    title: 'Kuis Konsep Sektor 4: Dekomposisi & Fungsi Modular',
    subtitle: 'Uji pemahaman subrutin F1/F2, abstraksi, dan pencegahan rekursi tak terbatas.',
    fase: 'FASE_D',
    questions: [
      {
        id: 'q4-1',
        prompt: 'Mengapa memecah lintasan zig-zag berulang ke dalam def fungsi_f1(): disebut Dekomposisi?',
        options: [
          'Karena kode dipecah menjadi bagian kecil yang fokus dan bisa dipanggil ulang',
          'Karena menghapus kode dari memori',
          'Karena membuat program lebih panjang',
          'Karena mematikan fungsi baterai',
        ],
        correctIndex: 0,
        explanation: 'Dekomposisi berarti membagi masalah kompleks menjadi sub-prosedur modular yang lebih sederhana dan reusable.',
      },
      {
        id: 'q4-2',
        prompt: 'Apa yang terjadi jika di dalam def fungsi_f1(): kita memanggil fungsi_f1() terus-menerus tanpa syarat berhenti?',
        options: [
          'Fungsi selesai dalam 1 langkah',
          'Infinite Recursion (batas pemanggilan fungsi terlampaui / stack overflow)',
          'Fungsi otomatis berubah jadi F2',
          'Semua kristal langsung terkumpul',
        ],
        correctIndex: 1,
        explanation: 'Pemanggilan fungsi ke dirinya sendiri tanpa base case menyebabkan rekursi tak terbatas dan membebani call stack.',
      },
      {
        id: 'q4-3',
        prompt: 'Jika main() memanggil fungsi_f1() sebanyak 2 kali, dan fungsi_f1() berisi 3 perintah gerak, berapa total perintah gerak yang dijalankan?',
        options: ['3 perintah', '5 perintah', '6 perintah', '2 perintah'],
        correctIndex: 2,
        explanation: 'Setiap pemanggilan fungsi_f1() menjalankan seluruh 3 perintah di dalamnya, sehingga 2 × 3 = 6 perintah.',
      },
    ],
  },
  {
    id: 'quiz-zone-5',
    zoneId: 'zone-5',
    title: 'Kuis Konsep Sektor 5 & 7: Logika Boolean, Gate & Agen KA',
    subtitle: 'Uji pemahaman If-Else, negasi NOT, gerbang AND/OR, serta jalur A*.',
    fase: 'FASE_E',
    questions: [
      {
        id: 'q5-1',
        prompt: 'Kapan kondisi (Ubin Biru AND Ada Halangan) bernilai BENAR?',
        options: [
          'Saat berada di ubin Kuning dan ada halangan',
          'Saat berada di ubin Biru meskipun jalan depan kosong',
          'HANYA jika berada di ubin Biru sekaligus ada halangan di depan',
          'Saat berada di ubin manapun',
        ],
        correctIndex: 2,
        explanation: 'Operator konjungsi AND hanya bernilai True apabila kedua kondisi penyusunnya bernilai True bersamaan.',
      },
      {
        id: 'q5-2',
        prompt: 'Manakah pernyataan yang benar mengenai operator logika OR?',
        codeSnippet: 'if robot.sensor_ubin() == "BIRU" or robot.sensor_ubin() == "KUNING":\n    robot.ambil_kristal()',
        options: [
          'Robot mengambil kristal jika berdiri di ubin Biru saja, Kuning saja, atau salah satunya',
          'Robot tidak pernah mengambil kristal karena tidak mungkin Biru dan Kuning bersamaan',
          'Robot melompat sebelum mengambil kristal',
          'Hanya aktif di ubin abu-abu biasa',
        ],
        correctIndex: 0,
        explanation: 'Operator disjungsi OR bernilai True jika salah satu syaratnya terpenuhi.',
      },
      {
        id: 'q5-3',
        prompt: 'Pada algoritma pencarian jalur A* (A-Star) di Lab KA, apa peran nilai heuristik h (Jarak Manhattan)?',
        options: [
          'Mengacak arah langkah robot secara acak',
          'Memperkirakan sisa jarak menuju target sehingga pencarian lebih fokus ke arah tujuan dibanding BFS murni',
          'Menghapus seluruh rintangan tembok di peta',
          'Menggandakan biaya langkah setiap blok',
        ],
        correctIndex: 1,
        explanation: 'A* menggabungkan biaya tempuh aktual (g) dan estimasi jarak sisa ke tujuan (h) sehingga mengeksplorasi lebih sedikit node daripada BFS.',
      },
    ],
  },
  {
    id: 'quiz-zone-6',
    zoneId: 'zone-debug',
    title: 'Kuis Konsep Sektor 6: Debugging & Forensik Kode',
    subtitle: 'Uji keterampilan menemukan Off-by-One error, breakpoint, dan trace table.',
    fase: 'FASE_D',
    questions: [
      {
        id: 'q6-1',
        prompt: 'Robot berhenti 1 langkah tepat sebelum mencapai Terminal Emas padahal kode tidak error. Kesalahan ini lazim disebut...',
        options: [
          'Syntax Crash',
          'Off-by-One Error',
          'Memory Leak',
          'Portal Overload',
        ],
        correctIndex: 1,
        explanation: 'Off-by-One error terjadi ketika jumlah iterasi loop kurang atau lebih satu langkah dari target yang semestinya.',
      },
      {
        id: 'q6-2',
        prompt: 'Apa fungsi memasang Breakpoint (titik henti) pada sebuah blok kode saat debugging?',
        options: [
          'Menghapus blok tersebut secara permanen',
          'Menjeda eksekusi tepat sebelum/saat blok dijalankan agar isi RAM dan posisi robot dapat diperiksa',
          'Mempercepat animasi hingga selesai seketika',
          'Mengubah warna tema halaman',
        ],
        correctIndex: 1,
        explanation: 'Breakpoint menghentikan eksekusi sementara pada titik krusial sehingga programmer bisa melakukan inspeksi step-by-step atau mundur 1 langkah.',
      },
      {
        id: 'q6-3',
        prompt: 'Perintah sudah benar membelokkan robot, tetapi di dunia 3D robot belok ke jurang alih-alih ke jalur kanan. Jenis bug apakah ini?',
        options: [
          'Logic / Semantic Error',
          'Hardware Failure',
          'Network Timeout',
          'Empty List Warning',
        ],
        correctIndex: 0,
        explanation: 'Program tetap berjalan tanpa crash sintaks, tetapi menghasilkan perilaku salah karena keliru logika arah (Semantic/Logic Error).',
      },
    ],
  },
  {
    id: 'quiz-zone-8',
    zoneId: 'zone-expedition',
    title: 'Kuis Konsep Sektor 8: Ekspedisi Luas & Event Anomali',
    subtitle: 'Uji pemahaman algoritma skalabel di peta luas, anggaran energi, dan event dinamis.',
    fase: 'FASE_E',
    questions: [
      {
        id: 'q8-1',
        prompt: 'Mengapa pemecahan fungsi F1/F2 dan perulangan sangat membantu di arena luas seperti 11×7 atau 12×8?',
        options: [
          'Agar ukuran layar menjadi lebih kecil',
          'Menjaga jumlah blok kode tetap ringkas dan mudah dirawat meski jarak lintasan sangat panjang',
          'Membuat robot melompat otomatis tanpa perintah',
          'Menghapus semua kristal di peta',
        ],
        correctIndex: 1,
        explanation: 'Skalabilitas algoritma memungkinkan satu pola kode ringkas menangani lintasan atau data berskala besar tanpa menulis ulang perintah satu per satu.',
      },
      {
        id: 'q8-2',
        prompt: 'Dalam simulasi berbasis event (event-driven), apa yang terjadi ketika robot menginjak titik pemicu kejutan?',
        options: [
          'State lingkungan (seperti jembatan, laser, atau portal) dapat berubah secara dinamis saat runtime',
          'Program langsung dihapus',
          'Variabel selalu kembali ke nol',
          'Kamera tidak bisa digeser lagi',
        ],
        correctIndex: 0,
        explanation: 'Trigger berbasis event memicu aksi otomatis saat kondisi tercapai—misalnya memunculkan jembatan atau memadamkan laser secara real-time.',
      },
      {
        id: 'q8-3',
        prompt: 'Jika baterai awal 8, robot melangkah 20 kali, dan hanya ada 1 Charger (+4), strategi apa yang membuat misi tetap berhasil?',
        options: [
          'Berputar di tempat sampai baterai habis',
          'Memanfaatkan rute ke titik kejutan penambah energi atau menghemat langkah maju',
          'Menghapus semua blok gerak',
          'Mengabaikan posisi Terminal Emas',
        ],
        correctIndex: 1,
        explanation: 'Dalam constraint routing, agen harus memperhitungkan lokasi pengisian energi (charger/anomali) agar total sumber daya mencukupi hingga tujuan akhir.',
      },
    ],
  },
];

export function getQuizForZone(zoneId: string): ConceptQuiz | undefined {
  return CONCEPT_QUIZZES.find((q) => q.zoneId === zoneId);
}

export function getQuizById(quizId: string): ConceptQuiz | undefined {
  return CONCEPT_QUIZZES.find((q) => q.id === quizId);
}
