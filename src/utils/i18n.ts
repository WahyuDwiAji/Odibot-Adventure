import { CommandType } from '../types/game';
import { UiLanguage } from './settings';

export interface CommandLabelSet {
  label: string;
  shortLabel: string;
  hint: string;
}

const COMMAND_LABELS_ID: Record<CommandType, CommandLabelSet> = {
  MOVE_FORWARD: { label: 'Maju', shortLabel: 'Maju', hint: 'Jalan 1 langkah ke depan' },
  TURN_LEFT: { label: 'Putar Kiri', shortLabel: 'Kiri', hint: 'Belok 90° ke kiri' },
  TURN_RIGHT: { label: 'Putar Kanan', shortLabel: 'Kanan', hint: 'Belok 90° ke kanan' },
  JUMP: { label: 'Lompat', shortLabel: 'Lompat', hint: 'Naik/turun tebing setinggi 1 tingkat' },
  COLLECT: { label: 'Ambil Kristal', shortLabel: 'Ambil', hint: 'Kumpulkan kristal di ubin ini' },
  TOGGLE_SWITCH: { label: 'Tekan Saklar', shortLabel: 'Saklar', hint: 'Aktifkan tombol jembatan/laser' },
  SET_VAR: { label: 'Atur Variabel', shortLabel: 'Set Var', hint: 'Simpan nilai ke memori RAM' },
  CHANGE_VAR: { label: 'Ubah Variabel', shortLabel: 'Ubah Var', hint: 'Tambah atau kurangi nilai memori' },
  REPEAT: { label: 'Ulangi (Loop)', shortLabel: 'Ulangi N×', hint: 'Ulangi perintah di dalamnya N kali' },
  WHILE_VAR: { label: 'Selama (Kondisi)', shortLabel: 'Selama', hint: 'Ulangi selama syarat masih benar' },
  READ_LIST: { label: 'Baca Daftar', shortLabel: 'Daftar[]', hint: 'Jalankan semua instruksi di dalam List' },
  IF_COLOR: { label: 'Jika Warna Ubin', shortLabel: 'Jika Warna', hint: 'Cek warna lantai biru / kuning' },
  IF_OBSTACLE: { label: 'Jika Ada Halangan', shortLabel: 'Jika Halang', hint: 'Deteksi tembok/tepi/bahaya di depan' },
  IF_VAR: { label: 'Jika Nilai Memori', shortLabel: 'Jika Var', hint: 'Bandingkan nilai variabel RAM' },
  CALL_F1: { label: 'Panggil F1()', shortLabel: 'Panggil F1', hint: 'Jalankan resep di tab F1' },
  CALL_F2: { label: 'Panggil F2()', shortLabel: 'Panggil F2', hint: 'Jalankan resep di tab F2' },
};

const COMMAND_LABELS_EN: Record<CommandType, CommandLabelSet> = {
  MOVE_FORWARD: { label: 'Move Forward', shortLabel: 'Move', hint: 'Step 1 tile forward' },
  TURN_LEFT: { label: 'Turn Left', shortLabel: 'Left', hint: 'Rotate 90° counter-clockwise' },
  TURN_RIGHT: { label: 'Turn Right', shortLabel: 'Right', hint: 'Rotate 90° clockwise' },
  JUMP: { label: 'Jump', shortLabel: 'Jump', hint: 'Leap up or down 1 cliff level' },
  COLLECT: { label: 'Collect Crystal', shortLabel: 'Collect', hint: 'Pick up crystal on current tile' },
  TOGGLE_SWITCH: { label: 'Toggle Switch', shortLabel: 'Switch', hint: 'Trigger bridge or laser switch' },
  SET_VAR: { label: 'Set Variable', shortLabel: 'Set Var', hint: 'Store a value in RAM memory' },
  CHANGE_VAR: { label: 'Change Variable', shortLabel: 'Chg Var', hint: 'Increment or decrement memory value' },
  REPEAT: { label: 'Repeat (Loop)', shortLabel: 'Repeat N×', hint: 'Repeat inner commands N times' },
  WHILE_VAR: { label: 'While (Condition)', shortLabel: 'While', hint: 'Repeat while condition holds true' },
  READ_LIST: { label: 'Read List', shortLabel: 'List[]', hint: 'Execute all items stored in a List' },
  IF_COLOR: { label: 'If Tile Color', shortLabel: 'If Color', hint: 'Check blue or yellow sensor floor' },
  IF_OBSTACLE: { label: 'If Obstacle Ahead', shortLabel: 'If Blocked', hint: 'Detect wall, gap, or hazard ahead' },
  IF_VAR: { label: 'If Memory Value', shortLabel: 'If Var', hint: 'Compare RAM variable value' },
  CALL_F1: { label: 'Call F1()', shortLabel: 'Call F1', hint: 'Run commands inside subroutine F1' },
  CALL_F2: { label: 'Call F2()', shortLabel: 'Call F2', hint: 'Run commands inside subroutine F2' },
};

export function getCommandLabels(lang: UiLanguage = 'id'): Record<CommandType, CommandLabelSet> {
  return lang === 'en' ? COMMAND_LABELS_EN : COMMAND_LABELS_ID;
}

export const UI_TEXT = {
  id: {
    mainProgram: 'Program Utama',
    blocksLabel: 'Balok',
    blocksCountUnit: 'balok',
    efficiencyOptimal: '3★ Optimal',
    efficiencyGood: '2★ Efisien',
    efficiencyPass: '1★ Selesai',
    emptySequence: 'Belum ada balok di sini — klik balok di sebelah kiri untuk mulai menyusun algoritma.',
    clearAll: 'Kosongkan',
    starterCode: 'Contoh Awal',
    runBtn: 'Jalankan',
    stopBtn: 'Hentikan',
    resumeBtn: 'Lanjutkan',
    stepOnceBtn: '1 Langkah',
    stepBackBtn: 'Mundur',
    resetBtn: 'Reset Posisi',
    speedLabel: 'Kecepatan',
    controlsLabel: 'Kemudi',
    followLabel: 'Ikuti',
    hologramLabel: 'Jejak',
    minimapLabel: 'Peta',
    rotateLabel: 'Putar',
    theoryBtn: 'Teori Komputasi',
    tipsBtn: 'Tips Level',
    solutionBtn: 'Contoh Solusi',
    victoryEyebrow: 'Misi Berhasil Dituntaskan',
    nextMission: 'Misi Berikutnya',
    replayMission: 'Ulangi',
    allMissions: 'Pilih Level',
    shareCardBtn: 'Kartu Kemenangan',
    downloadingCard: 'Menyiapkan PNG...',
    challengeFriendBtn: 'Tantang Teman',
    certificateBtn: 'Sertifikat',
    viewPython: 'Lihat Kode Python',
    hidePython: 'Sembunyikan Kode Python',
    briefingAckBtn: 'Siap, Mulai Misi!',
    briefingHeader: 'Transmisi Radio Misi',
  },
  en: {
    mainProgram: 'Main Program',
    blocksLabel: 'Blocks',
    blocksCountUnit: 'blocks',
    efficiencyOptimal: '3★ Optimal',
    efficiencyGood: '2★ Efficient',
    efficiencyPass: '1★ Clear',
    emptySequence: 'No blocks here yet — click a command block on the left to start building your algorithm.',
    clearAll: 'Clear All',
    starterCode: 'Starter Code',
    runBtn: 'Run',
    stopBtn: 'Stop',
    resumeBtn: 'Resume',
    stepOnceBtn: 'Step',
    stepBackBtn: 'Back',
    resetBtn: 'Reset',
    speedLabel: 'Speed',
    controlsLabel: 'Controls',
    followLabel: 'Follow',
    hologramLabel: 'Ghost',
    minimapLabel: 'Map',
    rotateLabel: 'Rotate',
    theoryBtn: 'CS Theory',
    tipsBtn: 'Level Tips',
    solutionBtn: 'Sample Fix',
    victoryEyebrow: 'Mission Accomplished',
    nextMission: 'Next Mission',
    replayMission: 'Replay',
    allMissions: 'All Levels',
    shareCardBtn: 'Victory Card',
    downloadingCard: 'Generating PNG...',
    challengeFriendBtn: 'Challenge Friend',
    certificateBtn: 'Certificate',
    viewPython: 'View Python Code',
    hidePython: 'Hide Python Code',
    briefingAckBtn: 'Roger That, Start!',
    briefingHeader: 'Mission Radio Transmission',
  },
} as const;

export function getUiText(lang: UiLanguage = 'id') {
  return lang === 'en' ? UI_TEXT.en : UI_TEXT.id;
}
