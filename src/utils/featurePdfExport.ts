import { jsPDF } from 'jspdf';
import { TOTAL_LEVELS_COUNT } from '../data/constants';
import { ACHIEVEMENT_BADGES } from '../data/badges';

interface PdfSectionItem {
  title: string;
  desc: string;
}

interface PdfSection {
  number: string;
  title: string;
  accent: [number, number, number];
  intro?: string;
  items: PdfSectionItem[];
}

const FEATURE_SECTIONS: PdfSection[] = [
  {
    number: '01',
    title: 'Beranda Interaktif & Atmosfer Visual',
    accent: [16, 185, 129],
    intro:
      'Halaman utama dirancang agar menarik perhatian siswa sekaligus menjaga keterbacaan teks dan kemudahan akses ke semua modul belajar.',
    items: [
      {
        title: 'Panorama Stasiun Luar Angkasa Futuristis & Hujan Kode',
        desc: 'Halaman utama menampilkan panorama stasiun luar angkasa futuristis berlatar Bumi dan kosmos dengan efek grid neon, sirkuit PCB berdenyut, dan keterbacaan teks yang tetap tajam.',
      },
      {
        title: '5 Tema Progresi Dinamis',
        desc: 'Tampilan warna dan efek kosmik beranda berevolusi otomatis mengikuti jumlah misi dan bintang yang berhasil dikumpulkan siswa (dari Deep Space hingga Master Gold).',
      },
      {
        title: 'Maskot Interaktif Odibot (Kodi)',
        desc: 'Menampilkan robot Kodi sesuai kostum aktif yang dapat diklik untuk mengeluarkan efek suara sapaan robot atau membuka Bengkel Kostum.',
      },
      {
        title: 'Status Progres & Bahasa Ganda (ID / EN)',
        desc: 'Menampilkan ringkasan misi selesai, total lencana, streak tantangan harian, serta dukungan pergantian label navigasi Bahasa Indonesia dan Bahasa Inggris.',
      },
    ],
  },
  {
    number: '02',
    title: `Kurikulum Petualangan ${TOTAL_LEVELS_COUNT} Misi (8 Sektor Bertingkat)`,
    accent: [6, 182, 212],
    intro:
      'Materi koding disusun bertahap dari dasar runtunan hingga logika kecerdasan artifisial dalam 8 sektor pembelajaran:',
    items: [
      {
        title: 'Sektor 1: Manajemen Memori RAM & State Variabel (17 Misi)',
        desc: 'Memperkenalkan urutan instruksi sekuensial, mutasi nilai baterai, penghitung kristal (counter), elevasi ketinggian Z, dan saklar boolean.',
      },
      {
        title: 'Sektor 2: Siklus Iterasi Otomatis - For & While (16 Misi)',
        desc: 'Melatih efisiensi kode (prinsip DRY) menggunakan perulangan terhitung (For Loop) serta perulangan bersyarat real-time (While Loop).',
      },
      {
        title: 'Sektor 3: Arsitektur Struktur Data - List & Array (16 Misi)',
        desc: 'Mengenalkan antrean daftar rute perintah (array), pembacaan indeks berbasis nol (0-based indexing), dan eksekusi list otomatis.',
      },
      {
        title: 'Sektor 4: Rekayasa Fungsi Modular - Subrutin F1 & F2 (19 Misi)',
        desc: 'Melatih dekomposisi masalah dengan merangkum pola perintah berulang ke dalam subrutin fungsi F1() dan F2() yang dipanggil dari program utama.',
      },
      {
        title: 'Sektor 5: Logika Boolean, Sensor & Gerbang Keamanan (25 Misi)',
        desc: 'Menggabungkan sensor warna ubin, sensor halangan di depan robot, percabangan If-Else, serta kondisi variabel dinamis.',
      },
      {
        title: 'Sektor 6: Laboratorium Forensik & Detektif Bug Siber (18 Misi)',
        desc: 'Siswa menganalisis program rusak yang sudah terisi, menelusuri baris demi baris dengan mode 1 Langkah dan Tabel Trace, lalu memperbaiki bug logikanya.',
      },
      {
        title: 'Sektor 7: Sistem Otonom, Peti, Portal & Logika Majemuk (26 Misi)',
        desc: 'Tantangan terpadu memadukan dorong peti logistik, stasiun isi ulang baterai, teleportasi portal kuantum, dan gerbang logika majemuk (AND/OR/NOT).',
      },
      {
        title: 'Sektor 8: Ekspedisi Galaksi Luas & Anomali Kejutan (13 Misi)',
        desc: 'Misi berskala luas hingga 12×8 petak dengan fitur kamera Ikuti Robot serta event kejutan dinamis di misi tertentu (jembatan kuantum, sinyal EMP, super-kapasitor, dan portal rahasia).',
      },
    ],
  },
  {
    number: '03',
    title: 'Arena 3D/2D Isometrik & Mekanika Ubin',
    accent: [59, 130, 246],
    items: [
      {
        title: 'Kamera 3D Isometrik & Mode 2D Datar',
        desc: 'Arena dapat dilihat dalam perspektif 3D maupun 2D, diputar sudut pandangnya, diperbesar/perkecil (zoom), dan digeser dengan sentuhan atau mouse.',
      },
      {
        title: 'Ragam Ubin & Objek Interaktif',
        desc: 'Mencakup Ubin Datar, Tebing Bertingkat (+1m/+2m), Kristal Energi, Terminal Emas (tujuan akhir), Saklar & Gerbang Laser Merah, Sensor Biru & Kuning, Peti Logistik, Charger Baterai, dan Portal Kuantum.',
      },
      {
        title: 'Kemudi D-Pad Manual & Pintasan Keyboard',
        desc: 'Siswa dapat mencoba rute secara langsung dengan D-Pad sentuh atau keyboard (W/Panah Atas untuk maju, A/D untuk putar, J lompat, E ambil, F saklar, Spasi jalankan, R reset).',
      },
    ],
  },
  {
    number: '04',
    title: 'Workspace Balok Visual & Penerjemah Python Real-Time',
    accent: [168, 85, 247],
    items: [
      {
        title: 'Palet 16 Balok Perintah Terkategori',
        desc: 'Tersedia kategori Gerak (Maju, Putar Kiri/Kanan, Lompat Tebing, Ambil Kristal, Saklar Laser), Loop (Ulangi/For, Selama/While), Variabel & Data (Atur Variabel, Ubah Variabel, Baca List Rute), Logika (Cek Warna, Jika Halangan, Jika Nilai + cabang Else), dan Fungsi (Panggil F1, Panggil F2).',
      },
      {
        title: 'Editor Susunan Kode Fleksibel',
        desc: 'Mendukung tambah balok ke dalam blok bersarang (Loop/If), ubah urutan naik-turun, hapus cepat, serta tab khusus Program Utama, F1, dan F2.',
      },
      {
        title: 'Transisi ke Pemrograman Teks Python',
        desc: 'Tab Python di workspace menerjemahkan seluruh susunan balok siswa menjadi sintaks Python asli secara langsung (live transpiler) sehingga memudahkan transisi ke coding berbasis teks.',
      },
    ],
  },
  {
    number: '05',
    title: 'Inspektor Memori RAM, Penelusuran Trace & Bantuan Belajar',
    accent: [245, 158, 11],
    items: [
      {
        title: 'Eksekusi 1 Langkah (Step-by-Step) & Auto-Run',
        desc: 'Selain tombol Jalankan penuh, siswa dapat mengeksekusi instruksi satu per satu sambil melihat sorotan balok aktif, atau mengaktifkan Auto-Run.',
      },
      {
        title: 'Inspektor Memori RAM & Tabel Trace',
        desc: 'Menampilkan nilai variabel baterai, kristal, koordinat posisi (X, Y), arah hadap, dan riwayat langkah eksekusi secara transparan.',
      },
      {
        title: 'Sistem Penilaian Efisiensi 1 - 3 Bintang',
        desc: 'Menilai efisiensi algoritma siswa berdasarkan batas jumlah balok optimal (Maks. Bintang) agar siswa terdorong menyederhanakan kode memakai Loop dan Fungsi.',
      },
      {
        title: 'Petunjuk Misi, Contoh Solusi & Tur Antarmuka',
        desc: 'Tersedia tombol Petunjuk, Contoh Solusi pada level pengantar, Tips Sektor, serta Tur Interaktif bagi pengguna baru.',
      },
    ],
  },
  {
    number: '06',
    title: 'Tantangan Harian (Daily Challenge)',
    accent: [249, 115, 22],
    items: [
      {
        title: 'Misi Harian Deterministik (Solvable Guarantee)',
        desc: 'Menghasilkan peta tantangan unik setiap hari yang sama untuk semua pengguna dan telah terverifikasi selalu dapat diselesaikan.',
      },
      {
        title: 'Pelacak Streak Harian',
        desc: 'Mencatat konsistensi belajar harian (streak berapa hari berturut-turut) yang tampil langsung di halaman utama.',
      },
    ],
  },
  {
    number: '07',
    title: 'Lab Mini Kecerdasan Artifisial (KA)',
    accent: [217, 70, 239],
    items: [
      {
        title: 'Visualizer Algoritma Pencarian Jalur (BFS vs A*)',
        desc: 'Simulasi interaktif grid 6x6 untuk membandingkan cara kerja Breadth-First Search (BFS) dan A* (heuristik jarak Manhattan) dalam menemukan rute terpendek.',
      },
      {
        title: 'Eksplorasi Aturan Keputusan & Agen Cerdas',
        desc: 'Siswa dapat mengubah posisi dinding rintangan, memutar simulasi langkah demi langkah, dan memahami konsep frontier, visited node, serta biaya jalur (g, h, f).',
      },
    ],
  },
  {
    number: '08',
    title: 'Kuis Konsep & Arena Kuis Live Real-Time',
    accent: [244, 63, 94],
    items: [
      {
        title: 'Kuis Konsep Formatif per Sektor',
        desc: 'Bank soal pilihan ganda berjenjang untuk menguji pemahaman materi tiap sektor, lengkap dengan cuplikan kode Python, pembahasan langsung, dan penyimpanan skor terbaik.',
      },
      {
        title: 'Kuis Live Serentak Berbasis PIN (Host & Peserta)',
        desc: 'Fitur kuis kelas real-time melalui Firebase Firestore: guru membuat ruang dengan PIN 6 digit dan memilih paket soal (per sektor atau campuran), siswa bergabung dari perangkat masing-masing.',
      },
      {
        title: 'Timer Soal, Skor Kecepatan, Streak & Podium Juara',
        desc: 'Setiap pertanyaan memiliki hitung mundur waktu, poin otomatis berbasis kecepatan + bonus streak, grafik batang distribusi jawaban A/B/C/D real-time, Podium Juara 1-2-3, dan ekspor hasil CSV.',
      },
    ],
  },
  {
    number: '09',
    title: 'Studio Sandbox & Hub Komunitas',
    accent: [234, 179, 8],
    items: [
      {
        title: 'Desainer Peta Kustom (4x4 hingga 6x6)',
        desc: 'Siswa maupun guru dapat merancang misi sendiri menggunakan kuas Ubin Datar, Tebing, Kristal, Peti, Portal, Charger, Sensor Warna, serta menautkan Saklar dengan Gerbang Laser.',
      },
      {
        title: 'Simpan Lokal, Kode Berbagi & Galeri Komunitas',
        desc: 'Peta kustom dapat disimpan di perangkat, dibagikan lewat kode teks (Share Code), atau dipublikasikan ke Galeri Komunitas agar bisa dimainkan dan disukai (Like) pengguna lain.',
      },
    ],
  },
  {
    number: '10',
    title: 'Kurikulum Merdeka (CP & ATP) & Mode Kelas Guru',
    accent: [16, 185, 129],
    items: [
      {
        title: 'Pemetaan CP & ATP Fase C, D, E, dan F',
        desc: 'Menghubungkan misi dan kuis Odibot secara langsung ke Capaian Pembelajaran (CP) dan Alur Tujuan Pembelajaran (ATP) untuk jenjang SD (khusus Fase C Kelas 5–6), SMP (Fase D), serta SMA/SMK (Fase E & F).',
      },
      {
        title: 'Mode Kelas Live Guru-Siswa',
        desc: 'Guru dapat membuat Ruang Kelas dengan kode unik dan paket target ATP tertentu. Siswa bergabung memakai kode ruang sehingga progres misi, bintang, dan rata-rata kuis terpantau live.',
      },
      {
        title: 'Ekspor Rapor Siswa & Rekap Kelas',
        desc: 'Mendukung unduhan Rapor Individu siswa dalam format CSV dan HTML Siap Cetak, serta Rekapitulasi Seluruh Kelas dalam format CSV untuk arsip penilaian guru.',
      },
    ],
  },
  {
    number: '11',
    title: 'Gamifikasi, Bengkel Kostum & Papan Peringkat',
    accent: [245, 158, 11],
    items: [
      {
        title: '5 Kostum Unik Robot Odibot',
        desc: 'Bintang yang dikumpulkan membuka skin robot baru dengan desain visual berbeda: Aero-Pod Classic (0★), Pulse AudioBot (5★), Holodrone Jet (15★), Orbital Bio-Probe (25★), dan Quantum Apex Prime (40★).',
      },
      {
        title: `${ACHIEVEMENT_BADGES.length} Lencana Prestasi & Papan Peringkat Global`,
        desc: 'Penghargaan otomatis seperti Arsitek Memori, Master Perulangan, Detektif Forensik, hingga Juara Koding & KA, lengkap dengan Papan Peringkat online Firebase.',
      },
    ],
  },
  {
    number: '12',
    title: 'Sinkronisasi Cloud, Audio, Aksesibilitas & PWA Offline',
    accent: [56, 189, 248],
    items: [
      {
        title: 'Sinkronisasi Google Cloud & Firebase',
        desc: 'Masuk dengan akun Google untuk mencadangkan progres level, bintang, kostum, lencana, dan skor kuis ke cloud sehingga aman saat berpindah perangkat.',
      },
      {
        title: 'Audio Adaptif & Aksesibilitas Inklusif',
        desc: 'Pengaturan volume SFX, musik latar adaptif (BGM), ukuran teks (Normal/Besar), Kurangi Efek Gerak (Reduced Motion), Mode Ramah Buta Warna (Dual-Coding pola geometris di atas ubin), dan Pembaca Teks Suara (Text-to-Speech).',
      },
      {
        title: 'Aplikasi Siap Offline (PWA)',
        desc: 'Dapat diinstal di HP maupun laptop dan caching aset inti memungkinkan pembelajaran misi tetap berjalan lancar meskipun koneksi internet terputus.',
      },
    ],
  },
];

function drawPageFooter(doc: jsPDF, pageNum: number, totalPages: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(16, pageHeight - 14, pageWidth - 16, pageHeight - 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Odibot Adventure - Platform Belajar Koding & Kecerdasan Artifisial (Wahyu Dwi Aji, S.Pd., M.Pd.)',
    16,
    pageHeight - 9
  );
  doc.text(`Halaman ${pageNum} dari ${totalPages}`, pageWidth - 16, pageHeight - 9, {
    align: 'right',
  });
}

export function exportOdibotFeaturesPdf(): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 20;

  let y = 14;

  // --- Cover / Header Banner ---
  doc.setFillColor(15, 23, 42); // slate-900
  doc.roundedRect(marginX, y, contentWidth, 38, 3, 3, 'F');

  // Top emerald + cyan accent stripe inside banner
  doc.setFillColor(16, 185, 129);
  doc.rect(marginX, y, contentWidth * 0.5, 2, 'F');
  doc.setFillColor(6, 182, 212);
  doc.rect(marginX + contentWidth * 0.5, y, contentWidth * 0.5, 2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('ODIBOT ADVENTURE', marginX + 7, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(103, 232, 249); // cyan-300
  doc.text(
    'Dokumentasi Lengkap Fitur Platform Koding & Kecerdasan Artifisial (KA)',
    marginX + 7,
    y + 19
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${TOTAL_LEVELS_COUNT} Misi (8 Sektor)  |  SD Fase C · SMP Fase D · SMA Fase E–F  |  Kuis Live PIN  |  Lab KA  |  Sandbox`,
    marginX + 7,
    y + 27
  );
  doc.text(
    `Dicetak pada: ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}   |   Pengembang: Wahyu Dwi Aji, S.Pd., M.Pd.`,
    marginX + 7,
    y + 33
  );

  y += 45;

  // Quick Overview Box
  const overviewLines = doc.splitTextToSize(
    'Odibot Adventure adalah platform pembelajaran pemrograman visual-ke-teks (Python) dan dasar Kecerdasan Artifisial berbasis simulasi robot antariksa 3D/2D. Dirancang khusus sesuai Kurikulum Merdeka untuk siswa SD (khusus Fase C Kelas 5–6), SMP (Fase D), hingga SMA/SMK (Fase E & F) beserta perangkat evaluasi lengkap untuk guru.',
    contentWidth - 10
  );
  const overviewHeight = overviewLines.length * 4.4 + 8;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, y, contentWidth, overviewHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(overviewLines, marginX + 5, y + 6);
  y += overviewHeight + 7;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 18;
    }
  };

  for (const section of FEATURE_SECTIONS) {
    // Estimate header + at least first item so heading is never orphaned at page bottom
    const firstItem = section.items[0];
    const firstDescLines = firstItem
      ? doc.splitTextToSize(firstItem.desc, contentWidth - 8)
      : [];
    const introLines = section.intro
      ? doc.splitTextToSize(section.intro, contentWidth)
      : [];
    const minBlockHeight =
      14 +
      (introLines.length > 0 ? introLines.length * 4.3 + 3 : 0) +
      (firstItem ? 6 + firstDescLines.length * 4.2 + 4 : 0);

    ensureSpace(minBlockHeight);

    // Section Banner Heading
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(marginX, y, contentWidth, 9.5, 1.5, 1.5, 'F');
    doc.setFillColor(section.accent[0], section.accent[1], section.accent[2]);
    doc.rect(marginX, y, 2.5, 9.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${section.number}.  ${section.title}`, marginX + 6, y + 6.4);
    y += 12.5;

    if (introLines.length > 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.8);
      doc.setTextColor(71, 85, 105);
      doc.text(introLines, marginX + 1, y);
      y += introLines.length * 4.3 + 2.5;
    }

    for (const item of section.items) {
      const descLines = doc.splitTextToSize(item.desc, contentWidth - 8);
      const itemHeight = 5.2 + descLines.length * 4.2 + 2.8;
      ensureSpace(itemHeight);

      // Small colored bullet square
      doc.setFillColor(section.accent[0], section.accent[1], section.accent[2]);
      doc.circle(marginX + 2.5, y - 1.1, 1.1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.4);
      doc.setTextColor(15, 23, 42);
      doc.text(item.title, marginX + 6.5, y);
      y += 4.6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(51, 65, 85);
      doc.text(descLines, marginX + 6.5, y);
      y += descLines.length * 4.2 + 2.8;
    }

    y += 3.5;
  }

  // Add page numbers & footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawPageFooter(doc, p, totalPages);
  }

  doc.save('Panduan-Lengkap-Fitur-Odibot-Adventure.pdf');
}
