export type UserRole =
  | 'Admin'
  | 'Pengawas Sekolah'
  | 'Kepala Sekolah'
  | 'Pengawas Supervisi'
  | 'Guru';

export type StatusBerkas = 'Belum Dicek' | 'Disetujui' | 'Ditolak';
export type KelengkapanBerkas = 'Ada' | 'Belum Ada';
export type StatusPoinBerkas = 'Ada' | 'Tidak Ada';
export type TahapSupervisi = 'Persiapan' | 'Pelaksanaan' | 'Evaluasi';
export type TipePenilaianAspek = 'skor' | 'teks';
export type TargetMapelAspek = 'Umum' | 'BK';

export interface PoinBerkasItem {
  id: string;
  nama: string;
  deskripsi: string;
  orderIndex?: number;
}

export const DEFAULT_POIN_BERKAS: PoinBerkasItem[] = [
  {
    id: 'PB1',
    nama: 'RPP',
    deskripsi: 'Rencana Pelaksanaan Pembelajaran sesuai fase/kelas yang diampu.',
    orderIndex: 1,
  },
  {
    id: 'PB2',
    nama: 'Modul Ajar',
    deskripsi: 'Modul Ajar Kurikulum Merdeka lengkap dengan tujuan dan langkah pembelajaran.',
    orderIndex: 2,
  },
  {
    id: 'PB3',
    nama: 'Alur Tujuan Pembelajaran (ATP)',
    deskripsi: 'Dokumen CP, TP, dan Alur Tujuan Pembelajaran semester berjalan.',
    orderIndex: 3,
  },
  {
    id: 'PB4',
    nama: 'LKPD & Bahan Ajar',
    deskripsi: 'Lembar Kerja Peserta Didik dan bahan bacaan kontekstual.',
    orderIndex: 4,
  },
  {
    id: 'PB5',
    nama: 'Instrumen & Rubrik Asesmen',
    deskripsi: 'Instrumen asesmen awal, formatif, sumatif, beserta rubrik penilaian.',
    orderIndex: 5,
  },
];

export interface UserAccount {
  id?: string;
  uid?: string;
  email?: string;
  username: string;
  password: string;
  nama: string;
  role: UserRole;
  nip: string;
}

export interface GuruRecord {
  id: string;
  nip: string;
  namaGuru: string;
  mataPelajaran: string;
  tanggalPelaksanaan: string;
  supervisor: string;
  nipSupervisor: string;
  statusBerkas: StatusBerkas;
  kelengkapanBerkas: KelengkapanBerkas;
  linkDriveBerkas: string;
  catatanKepsek: string;
  cekBerkas?: Record<string, StatusPoinBerkas>;
  guruEmail?: string;
  supervisorEmail?: string;
  kepsekEmail?: string;
  pengawasEmail?: string;
}

export interface AspekItem {
  id: string;
  kelompok: string;
  aspek: string;
  kategoriDeskripsi: string;
  tipePenilaian?: TipePenilaianAspek;
  targetMapel?: TargetMapelAspek;
  orderIndex?: number;
}

export interface PenilaianItem {
  id?: string;
  guruId?: string;
  nipGuru: string;
  idAspek: string;
  tahap: TahapSupervisi;
  skor: 1 | 2 | 3 | 4 | 5 | null;
  teksRefleksi?: string;
  catatan: string;
  penilai: string;
}

export interface CatatanTahap {
  id?: string;
  guruId?: string;
  nipGuru: string;
  tahap: TahapSupervisi;
  masalah: string;
  pemecahan: string;
  rencanaTL: string;
  penilai: string;
  updatedAt: string;
}

export interface PengaturanSekolah {
  namaSekolah: string;
  dinasPendidikan: string;
  pemerintahDaerah: string;
  alamatSekolah: string;
  tahunPelajaran: string;
  semester: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  namaPengawasSekolah: string;
  nipPengawas: string;
  tanggalPelaksanaanUmum: string;
  tempatTanggalCetak: string;
  logoKiri?: string;
  logoKanan?: string;
}

export interface TahapSummary {
  jumlahAspek: number;
  terisi: number;
  totalSkor: number;
  skorMaksimal: number;
  nilai: number | null;
  predikat: string;
  mode: 'skor' | 'teks' | 'campuran';
}

export interface RekapGuru {
  guru: GuruRecord;
  persiapan: TahapSummary;
  pelaksanaan: TahapSummary;
  evaluasi: TahapSummary;
  nilaiRata: number | null;
  predikatAkhir: string;
  sudahLengkap: boolean;
}

export interface AspekKepsekItem {
  id: string;
  komponen: string;
  noUrut: number;
  uraianTugas: string;
  kodeBukti: string;
  namaBukti: string;
  orderIndex?: number;
}

export interface BerkasKepsekItem {
  id?: string;
  idAspek: string;
  linkDrive: string;
  catatanKepsek?: string;
  updatedAt?: string;
}

export interface PenilaianKepsekItem {
  id?: string;
  idAspek: string;
  skor: 0 | 1 | 2 | 3 | null;
  ket: string;
  penilai: string;
  tanggalPenilaian: string;
  updatedAt?: string;
}

export interface PkksSummary {
  jumlahBukti: number;
  terisi: number;
  totalSkor: number;
  skorMaksimal: number;
  nilai: number | null;
  predikat: string;
  perTugasScores: Record<string, number>;
}

export interface AppDatabasePayload {
  users: UserAccount[];
  guru: GuruRecord[];
  poinBerkas: PoinBerkasItem[];
  aspekPersiapan: AspekItem[];
  aspekPelaksanaan: AspekItem[];
  aspekEvaluasi: AspekItem[];
  penilaian: PenilaianItem[];
  catatanTahap: CatatanTahap[];
  pengaturan: PengaturanSekolah;
  rekap: RekapGuru[];
  aspekKepsek?: AspekKepsekItem[];
  berkasKepsek?: BerkasKepsekItem[];
  penilaianKepsek?: PenilaianKepsekItem[];
}

export const SKALA_RUBRIK: Array<{ skor: 1 | 2 | 3 | 4; label: string; ringkas: string }> = [
  { skor: 1, label: 'Kurang', ringkas: 'Belum memenuhi standar atau tidak tersedia' },
  { skor: 2, label: 'Cukup', ringkas: 'Sebagian terpenuhi, perlu pendampingan' },
  { skor: 3, label: 'Baik', ringkas: 'Memenuhi standar Kurikulum Merdeka' },
  { skor: 4, label: 'Amat Baik', ringkas: 'Sangat lengkap, kontekstual, dan inovatif' },
];

export const SKALA_RUBRIK_BK: Array<{
  skor: 1 | 2 | 3 | 4 | 5;
  label: string;
  ringkas: string;
}> = [
  { skor: 1, label: 'Sangat Kurang', ringkas: 'Tidak ada' },
  { skor: 2, label: 'Kurang', ringkas: 'Sedikit/Tidak Lengkap' },
  { skor: 3, label: 'Cukup', ringkas: 'Cukup Lengkap' },
  { skor: 4, label: 'Baik', ringkas: 'Jelas & Lengkap' },
  { skor: 5, label: 'Sangat Baik', ringkas: 'Sangat Lengkap & Rapi' },
];

export function hitungPredikat(nilai: number | null): string {
  if (nilai === null || Number.isNaN(nilai)) return 'Belum Dinilai';
  if (nilai >= 86) return 'Amat Baik';
  if (nilai >= 71) return 'Baik';
  if (nilai >= 56) return 'Cukup';
  return 'Kurang';
}

export function hitungPredikatBK(nilai: number | null): string {
  if (nilai === null || Number.isNaN(nilai)) return 'Belum Dinilai';
  if (nilai >= 91) return 'A (Sangat Baik)';
  if (nilai >= 76) return 'B (Baik)';
  if (nilai >= 61) return 'C (Cukup)';
  return 'D (Kurang)';
}

export function getKeteranganPredikatBK(nilai: number | null): string {
  if (nilai === null || Number.isNaN(nilai)) return 'Belum Dinilai';
  if (nilai >= 91) return 'Sangat Memenuhi Standar';
  if (nilai >= 76) return 'Memenuhi Standar';
  if (nilai >= 61) return 'Cukup Memenuhi Standar';
  return 'Perlu Pembinaan Khusus';
}

export const BK_BAGIAN_SUBTITLES: Record<string, string> = {
  'BAGIAN I: SUPERVISI ADMINISTRASI & PERENCANAAN PROGRAM':
    'AKOMODASI KOMPONEN 3 (PENYIMPANAN DATA), KOMPONEN 4 (PENGEMBANGAN PROGRAM), DAN KOMPONEN 7 (KEARSIPAN)',
  'BAGIAN II: SUPERVISI ASESMEN & PEMETAAN KEBUTUHAN SISWA':
    'AKOMODASI KOMPONEN 1 (NEED ASESMEN) DAN KOMPONEN 2 (PENGOLAHAN & PEMETAAN KEBUTUHAN)',
  'BAGIAN III: SUPERVISI AKADEMIK / PELAKSANAAN LAYANAN BK':
    'AKOMODASI KOMPONEN 5 (PERENCANAAN & PELAKSANAAN PROGRAM BK)',
  'BAGIAN IV: SUPERVISI KOLABORASI, KERJASAMA, & DUKUNGAN SISTEM':
    'AKOMODASI KOMPONEN 6 (KERJASAMA & PARTISIPASI) DAN ASPEK 7 (AKTIVITAS KOKURIKULER)',
  'BAGIAN V: SUPERVISI EVALUASI, PELAPORAN, & PENGEMBANGAN PROFESIONAL':
    'AKOMODASI KOMPONEN 8 (EVALUASI), KOMPONEN 9 (PELAPORAN), DAN KOMPONEN 10 (PENGEMBANGAN PROFESIONAL)',
};

export function parseAspekDeskripsi(raw?: string): {
  indikator: string;
  buktiFisik: string[];
} {
  const text = (raw || '').trim();
  if (!text) return { indikator: '', buktiFisik: [] };

  const marker = /Bukti Fisik\s*:/i;
  const match = text.match(marker);
  if (!match || match.index === undefined) {
    return { indikator: text, buktiFisik: [] };
  }

  const indikator = text.slice(0, match.index).trim();
  const buktiRaw = text.slice(match.index + match[0].length).trim();
  const buktiFisik = buktiRaw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);

  return { indikator, buktiFisik };
}

export function isGuruBK(mataPelajaran?: string): boolean {
  const normalized = (mataPelajaran || '').trim().toLowerCase();
  if (!normalized) return false;
  return (
    /\bb\.?k\.?\b/.test(normalized) ||
    (normalized.includes('bimbingan') && normalized.includes('konseling')) ||
    normalized === 'konseling'
  );
}

export function resolveAspekTargetMapel(
  item: Pick<AspekItem, 'id' | 'targetMapel'>
): TargetMapelAspek {
  if (item.targetMapel === 'BK' || item.id.startsWith('BK_')) {
    return 'BK';
  }
  return 'Umum';
}

export const DEFAULT_BK_ASPEK_PERSIAPAN: AspekItem[] = [
  {
    id: 'BK_P1',
    kelompok: 'BAGIAN I: SUPERVISI ADMINISTRASI & PERENCANAAN PROGRAM',
    aspek: 'Keamanan & Kearsipan Data BK',
    kategoriDeskripsi:
      'Mengelola, menyimpan, dan memelihara data konseli secara aman, rapi, serta menjaga kerahasiaan sesuai kode etik.\n\nBukti Fisik:\n• Cumulative Record (CR) / Data Kumulatif\n• Tempat penyimpanan data khusus/terkunci\n• Format Peta Sosial & Biodata Siswa',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 101,
  },
  {
    id: 'BK_P2',
    kelompok: 'BAGIAN I: SUPERVISI ADMINISTRASI & PERENCANAAN PROGRAM',
    aspek: 'Pengembangan Program BK',
    kategoriDeskripsi:
      'Menyusun Program Tahunan/Semesteran BK yang memuat 4 komponen layanan komprehensif.\n\nBukti Fisik:\n• Dokumen Program BK Tahunan/Semesteran\n• Draft awal & Notulensi Rapat Perencanaan',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 102,
  },
  {
    id: 'BK_P3',
    kelompok: 'BAGIAN I: SUPERVISI ADMINISTRASI & PERENCANAAN PROGRAM',
    aspek: 'Rencana Operasional (Action Plan)',
    kategoriDeskripsi:
      'Menjabarkan program ke dalam rencana operasional dan RPLBK tiap kelas secara terstruktur.\n\nBukti Fisik:\n• Dokumen Action Plan per kelas\n• Kalender Pendidikan / Sekolah\n• Dokumen RPL / RPLBK terperinci',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 103,
  },
  {
    id: 'BK_P4',
    kelompok: 'BAGIAN I: SUPERVISI ADMINISTRASI & PERENCANAAN PROGRAM',
    aspek: 'Manajemen & Tata Kelola Operasional',
    kategoriDeskripsi:
      'Menetapkan job description, tata kelola sarana/ anggaran, dan pencatatan harian kegiatan konselor.\n\nBukti Fisik:\n• Struktur Organisasi & Job Description\n• Jurnal Harian Konselor / Logbook\n• RAB BK & Inventaris Sarana-Prasarana',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 104,
  },
  {
    id: 'BK_P5',
    kelompok: 'BAGIAN II: SUPERVISI ASESMEN & PEMETAAN KEBUTUHAN SISWA',
    aspek: 'Pengembangan Instrumen Asesmen',
    kategoriDeskripsi:
      'Mengembangkan instrumen nontes (angket, ITP/ATP, DCM, sosiometri) & memfasilitasi psikotes.\n\nBukti Fisik:\n• Instrumen Nontes (Angket, DCM, Sosiometri)\n• Software/Hardcopy ITP-ATP\n• Berita Acara & Laporan Psikotes',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 105,
  },
  {
    id: 'BK_P6',
    kelompok: 'BAGIAN II: SUPERVISI ASESMEN & PEMETAAN KEBUTUHAN SISWA',
    aspek: 'Pengolahan & Pemetaan Data',
    kategoriDeskripsi:
      'Menganalisis data hasil tes & nontes untuk memetakan profil kebutuhan siswa individual dan kelompok.\n\nBukti Fisik:\n• Profil/Peta Kebutuhan Siswa (Individu & Kelompok)\n• Laporan Analisis ITP/ATP & DCM',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 106,
  },
  {
    id: 'BK_P7',
    kelompok: 'BAGIAN II: SUPERVISI ASESMEN & PEMETAAN KEBUTUHAN SISWA',
    aspek: 'Pemanfaatan Hasil Asesmen',
    kategoriDeskripsi:
      'Menggunakan data asesmen untuk menetapkan prioritas program BK, penempatan, dan bimbingan karir.\n\nBukti Fisik:\n• Catatan Konsultasi dengan Stakeholder\n• Rekomendasi Penempatan/Peminatan\n• Catatan Bimbingan Belajar & Karir',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 107,
  },
];

export const DEFAULT_BK_ASPEK_PELAKSANAAN: AspekItem[] = [
  {
    id: 'BK_L1',
    kelompok: 'BAGIAN III: SUPERVISI AKADEMIK / PELAKSANAAN LAYANAN BK',
    aspek: 'Pelaksanaan Layanan Dasar',
    kategoriDeskripsi:
      'Melaksanakan Bimbingan Klasikal & Bimbingan Kelompok secara terstruktur dan terevaluasi.\n\nBukti Fisik:\n• RPL Bimbingan Klasikal/Kelompok\n• Materi, Media, & Hasil Evaluasi Layanan\n• Jurnal Keterlaksanaan Bimbingan',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 108,
  },
  {
    id: 'BK_L2',
    kelompok: 'BAGIAN III: SUPERVISI AKADEMIK / PELAKSANAAN LAYANAN BK',
    aspek: 'Layanan Responsif (Konseling & Krisis)',
    kategoriDeskripsi:
      'Mengkonseling siswa yang membutuhkan bantuan segera/krisis secara individual maupun kelompok.\n\nBukti Fisik:\n• Transkrip & Catatan Konseling Individu/Kelompok\n• Form Evaluasi & Monitoring Konseling',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 109,
  },
  {
    id: 'BK_L3',
    kelompok: 'BAGIAN III: SUPERVISI AKADEMIK / PELAKSANAAN LAYANAN BK',
    aspek: 'Kunjungan Rumah & Konferensi Kasus',
    kategoriDeskripsi:
      'Merancang, melaksanakan, dan melaporkan Kunjungan Rumah (Home Visit) dan Konferensi Kasus.\n\nBukti Fisik:\n• Surat Tugas & Form Izin Home Visit\n• Laporan Home Visit & Case Conference\n• Notulensi & Daftar Hadir Konferensi Kasus',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 110,
  },
  {
    id: 'BK_L4',
    kelompok: 'BAGIAN III: SUPERVISI AKADEMIK / PELAKSANAAN LAYANAN BK',
    aspek: 'Alih Tangan Kasus (Referral)',
    kategoriDeskripsi:
      'Melaksanakan prosedur rujukan kepada pihak yang lebih ahli (Psikolog, Dokter, Lembaga Terkait).\n\nBukti Fisik:\n• Surat Rujukan / Referral\n• Form Persetujuan Orang Tua (Informed Consent)\n• Bukti Komunikasi dengan Pihak Luar',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 111,
  },
  {
    id: 'BK_L5',
    kelompok: 'BAGIAN III: SUPERVISI AKADEMIK / PELAKSANAAN LAYANAN BK',
    aspek: 'Perencanaan Individual & Karir',
    kategoriDeskripsi:
      'Membantu siswa menyusun tujuan pendidikan, pilihan studi lanjut/PT, dan pengembangan karir.\n\nBukti Fisik:\n• Individual Career Plan / Jurnal Karir Siswa\n• Laporan Konsultasi Studi Lanjut\n• Dokumen Pelatihan Kewirausahaan Siswa',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 112,
  },
  {
    id: 'BK_L6',
    kelompok: 'BAGIAN III: SUPERVISI AKADEMIK / PELAKSANAAN LAYANAN BK',
    aspek: 'Pemanfaatan Media & Teknologi BK',
    kategoriDeskripsi:
      'Mengembangkan dan memanfaatkan media/teknologi informasi dalam pemberian layanan BK.\n\nBukti Fisik:\n• Media BK (Infografis, Poster, Video, Modul)\n• Pemanfaatan SIM-BK / Media Sosial Sekolah',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 113,
  },
  {
    id: 'BK_L7',
    kelompok: 'BAGIAN IV: SUPERVISI KOLABORASI, KERJASAMA, & DUKUNGAN SISTEM',
    aspek: 'Kolaborasi Internal Sekolah',
    kategoriDeskripsi:
      'Bekerja sama secara aktif dengan guru mata pelajaran, wali kelas, dan pimpinan sekolah.\n\nBukti Fisik:\n• Catatan Rapat Koordinasi dengan Wali Kelas/Guru\n• Jadwal Kolaborasi Program Remidial/Pengayaan',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 114,
  },
  {
    id: 'BK_L8',
    kelompok: 'BAGIAN IV: SUPERVISI KOLABORASI, KERJASAMA, & DUKUNGAN SISTEM',
    aspek: 'Kemitraan Orang Tua & Masyarakat',
    kategoriDeskripsi:
      'Membangun komunikasi dan kemitraan strategis dengan orang tua serta lembaga/instansi luar.\n\nBukti Fisik:\n• Notulensi Pertemuan / Konsultasi Orang Tua\n• Dokumen MoU / Kerja Sama Eksternal\n• Grup Komunikasi Orang Tua/Masyarakat',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 115,
  },
  {
    id: 'BK_L9',
    kelompok: 'BAGIAN IV: SUPERVISI KOLABORASI, KERJASAMA, & DUKUNGAN SISTEM',
    aspek: 'Integrasi Program Kokurikuler',
    kategoriDeskripsi:
      'Merancang program kokurikuler berbasis pengembangan karakter, etika, dan kepemimpinan.\n\nBukti Fisik:\n• Dokumen Rencana Kegiatan Kokurikuler\n• Laporan Evaluasi Keterampilan Sosial & Karakter',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 116,
  },
];

export const DEFAULT_BK_ASPEK_EVALUASI: AspekItem[] = [
  {
    id: 'BK_E1',
    kelompok: 'BAGIAN V: SUPERVISI EVALUASI, PELAPORAN, & PENGEMBANGAN PROFESIONAL',
    aspek: 'Evaluasi Program BK',
    kategoriDeskripsi:
      'Mengevaluasi efektivitas proses dan hasil pelaksanaan program BK secara periodik.\n\nBukti Fisik:\n• Instrumen & Laporan Evaluasi Program\n• Data Hasil Analisis & Refleksi Diri Konselor',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 117,
  },
  {
    id: 'BK_E2',
    kelompok: 'BAGIAN V: SUPERVISI EVALUASI, PELAPORAN, & PENGEMBANGAN PROFESIONAL',
    aspek: 'Pelaporan & Akuntabilitas',
    kategoriDeskripsi:
      'Mempertanggungjawabkan ketercapaian program BK secara tertulis dan lisan kepada stakeholder.\n\nBukti Fisik:\n• Laporan Tahunan / Semesteran BK\n• Bukti Presentasi Laporan ke Kepala Sekolah',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 118,
  },
  {
    id: 'BK_E3',
    kelompok: 'BAGIAN V: SUPERVISI EVALUASI, PELAPORAN, & PENGEMBANGAN PROFESIONAL',
    aspek: 'Supervisi Latihan Profesional (Jika Ada)',
    kategoriDeskripsi:
      'Membimbing, memonitor, dan menilai mahasiswa calon konselor / Praktik PPL.\n\nBukti Fisik:\n• Jurnal Supervisi Mahasiswa PLP\n• Lembar Penilaian & Catatan Bimbingan',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 119,
  },
  {
    id: 'BK_E4',
    kelompok: 'BAGIAN V: SUPERVISI EVALUASI, PELAPORAN, & PENGEMBANGAN PROFESIONAL',
    aspek: 'Aktivitas Organisasi Profesi BK',
    kategoriDeskripsi:
      'Aktif dalam organisasi MGBK/ABKIN dan berpartisipasi dalam kegiatan pengembangan profesi.\n\nBukti Fisik:\n• KTA ABKIN / MGBK & Bukti Iuran\n• SK Pengurus / Sertifikat Kegiatan MGBK',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 120,
  },
  {
    id: 'BK_E5',
    kelompok: 'BAGIAN V: SUPERVISI EVALUASI, PELAPORAN, & PENGEMBANGAN PROFESIONAL',
    aspek: 'Pengembangan Diri & Karya Ilmiah',
    kategoriDeskripsi:
      'Mengikuti Diklat/Seminar, studi lanjut, serta melakukan PTBK atau publikasi karya ilmiah.\n\nBukti Fisik:\n• Sertifikat Diklat / Seminar / Webinar\n• Proposal / Laporan PTBK\n• Artikel Jurnal / Prosiding',
    tipePenilaian: 'skor',
    targetMapel: 'BK',
    orderIndex: 121,
  },
];

export const OBSOLETE_BK_ASPEK_IDS = ['BK_E6', 'BK_E7'] as const;

export function hasLegacyBkTemplate(
  aspekPersiapan: AspekItem[],
  aspekPelaksanaan: AspekItem[],
  aspekEvaluasi: AspekItem[]
): boolean {
  const bkP = aspekPersiapan.filter((a) => resolveAspekTargetMapel(a) === 'BK');
  const bkL = aspekPelaksanaan.filter((a) => resolveAspekTargetMapel(a) === 'BK');
  const bkE = aspekEvaluasi.filter((a) => resolveAspekTargetMapel(a) === 'BK');
  if (bkP.length === 0 && bkL.length === 0 && bkE.length === 0) return false;

  const hasObsolete = bkE.some((a) => a.id === 'BK_E6' || a.id === 'BK_E7');
  const p1 = bkP.find((a) => a.id === 'BK_P1');
  const p1Old = Boolean(p1 && p1.aspek !== DEFAULT_BK_ASPEK_PERSIAPAN[0].aspek);
  const missingNew = bkP.length < DEFAULT_BK_ASPEK_PERSIAPAN.length || bkL.length < DEFAULT_BK_ASPEK_PELAKSANAAN.length;
  return hasObsolete || p1Old || missingNew;
}

export function getDefaultBkAspekByTahap(tahap: TahapSupervisi): AspekItem[] {
  if (tahap === 'Persiapan') return DEFAULT_BK_ASPEK_PERSIAPAN.map((a) => ({ ...a }));
  if (tahap === 'Pelaksanaan') return DEFAULT_BK_ASPEK_PELAKSANAAN.map((a) => ({ ...a }));
  return DEFAULT_BK_ASPEK_EVALUASI.map((a) => ({ ...a }));
}

const LEGACY_BK_ASPEK_SIGNATURES = new Set([
  'Asesmen Kebutuhan (Analisis AKPD/AUM)',
  'Jurnal/Buku Harian Guru BK',
  'Evaluasi Proses',
]);

export function getAspekForGuru(
  aspekList: AspekItem[],
  tahap: TahapSupervisi,
  mataPelajaran?: string
): AspekItem[] {
  if (isGuruBK(mataPelajaran)) {
    const dbBk = aspekList.filter((a) => resolveAspekTargetMapel(a) === 'BK');
    const isLegacyStage =
      dbBk.some((a) => a.id === 'BK_E6' || a.id === 'BK_E7' || LEGACY_BK_ASPEK_SIGNATURES.has(a.aspek));
    return dbBk.length > 0 && !isLegacyStage ? dbBk : getDefaultBkAspekByTahap(tahap);
  }
  return aspekList.filter((a) => resolveAspekTargetMapel(a) !== 'BK');
}

export const DEFAULT_PKKS_KOMPONEN =
  'Komponen 3 : Supervisi Kepada Guru dan Tenaga Kependidikan (PKKS 3)';

export const DEFAULT_ASPEK_KEPSEK: AspekKepsekItem[] = [
  {
    id: 'PKKS_1_A',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 1,
    uraianTugas: 'Merencanakan program supervisi guru dan tenaga kependidikan',
    kodeBukti: 'a',
    namaBukti: 'SK Supervisor',
    orderIndex: 1,
  },
  {
    id: 'PKKS_1_B',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 1,
    uraianTugas: 'Merencanakan program supervisi guru dan tenaga kependidikan',
    kodeBukti: 'b',
    namaBukti: 'Jadwal supervisi guru',
    orderIndex: 2,
  },
  {
    id: 'PKKS_1_C',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 1,
    uraianTugas: 'Merencanakan program supervisi guru dan tenaga kependidikan',
    kodeBukti: 'c',
    namaBukti: 'Instrumen supervisi guru',
    orderIndex: 3,
  },
  {
    id: 'PKKS_1_D',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 1,
    uraianTugas: 'Merencanakan program supervisi guru dan tenaga kependidikan',
    kodeBukti: 'd',
    namaBukti: 'Program supervisi guru',
    orderIndex: 4,
  },
  {
    id: 'PKKS_2_A',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 2,
    uraianTugas: 'Melaksanakan supervisi guru',
    kodeBukti: 'a',
    namaBukti: 'Daftar hadir guru dalam pelaksanaan supervisi',
    orderIndex: 5,
  },
  {
    id: 'PKKS_2_B',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 2,
    uraianTugas: 'Melaksanakan supervisi guru',
    kodeBukti: 'b',
    namaBukti: 'Berita acara pelaksanaan supervisi guru',
    orderIndex: 6,
  },
  {
    id: 'PKKS_2_C',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 2,
    uraianTugas: 'Melaksanakan supervisi guru',
    kodeBukti: 'c',
    namaBukti: 'Dokumentasi refleksi pelaksanaan supervisi guru',
    orderIndex: 7,
  },
  {
    id: 'PKKS_2_D',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 2,
    uraianTugas: 'Melaksanakan supervisi guru',
    kodeBukti: 'd',
    namaBukti: 'Laporan pelaksanaan dan hasil supervisi guru',
    orderIndex: 8,
  },
  {
    id: 'PKKS_3_A',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 3,
    uraianTugas: 'Melaksanakan supervisi terhadap tenaga kependidikan',
    kodeBukti: 'a',
    namaBukti: 'SK Tenaga kependidikan',
    orderIndex: 9,
  },
  {
    id: 'PKKS_3_B',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 3,
    uraianTugas: 'Melaksanakan supervisi terhadap tenaga kependidikan',
    kodeBukti: 'b',
    namaBukti: 'Daftar hadir tenaga kependidikan dalam pelaksanaan tugas',
    orderIndex: 10,
  },
  {
    id: 'PKKS_4_A',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 4,
    uraianTugas: 'Melaksanakan Evaluasi Supervisi Guru dan Tenaga Kependidikan',
    kodeBukti: 'a',
    namaBukti: 'Laporan hasil pelaksanaan evaluasi supervisi guru',
    orderIndex: 11,
  },
  {
    id: 'PKKS_4_B',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 4,
    uraianTugas: 'Melaksanakan Evaluasi Supervisi Guru dan Tenaga Kependidikan',
    kodeBukti: 'b',
    namaBukti: 'Laporan hasil pelaksanaan evaluasi supervisi terhadap tenaga kependidikan',
    orderIndex: 12,
  },
  {
    id: 'PKKS_5_A',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 5,
    uraianTugas:
      'Menindaklanjuti hasil supervisi dalam rangka peningkatan profesionalisme guru dan Tenaga Kependidikan',
    kodeBukti: 'a',
    namaBukti: 'Laporan pelaksanaan tindak lanjut hasil supervisi guru',
    orderIndex: 13,
  },
  {
    id: 'PKKS_5_B',
    komponen: DEFAULT_PKKS_KOMPONEN,
    noUrut: 5,
    uraianTugas:
      'Menindaklanjuti hasil supervisi dalam rangka peningkatan profesionalisme guru dan Tenaga Kependidikan',
    kodeBukti: 'b',
    namaBukti: 'Laporan pelaksanaan tindak lanjut hasil supervisi tenaga kependidikan',
    orderIndex: 14,
  },
];

export const SKALA_PKKS: Array<{ skor: 0 | 1 | 2 | 3; label: string; ringkas: string }> = [
  { skor: 0, label: '0 — Tidak Ada', ringkas: 'Tidak terdapat bukti dokumen' },
  { skor: 1, label: '1 — Kurang', ringkas: 'Bukti ada sebagian kecil / kurang sesuai' },
  { skor: 2, label: '2 — Baik', ringkas: 'Bukti cukup lengkap & sesuai ketentuan' },
  { skor: 3, label: '3 — Sangat Baik', ringkas: 'Bukti lengkap, valid, dan sistematis' },
];

export function hitungPredikatPKKS(nilai: number | null): string {
  if (nilai === null || Number.isNaN(nilai)) return 'Belum Dinilai';
  if (nilai >= 91) return 'Amat Baik';
  if (nilai >= 76) return 'Baik';
  if (nilai >= 61) return 'Cukup';
  return 'Kurang';
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getAspekKepsekList(list?: AspekKepsekItem[] | null): AspekKepsekItem[] {
  const source = list && list.length > 0 ? list : DEFAULT_ASPEK_KEPSEK;
  return [...source].sort((a, b) => {
    if (a.noUrut !== b.noUrut) return a.noUrut - b.noUrut;
    const idxA = a.orderIndex ?? Number.MAX_SAFE_INTEGER;
    const idxB = b.orderIndex ?? Number.MAX_SAFE_INTEGER;
    if (idxA !== idxB) return idxA - idxB;
    return a.kodeBukti.localeCompare(b.kodeBukti, 'id');
  });
}

export interface AspekKepsekGroup {
  key: string;
  komponen: string;
  noUrut: number;
  uraianTugas: string;
  items: AspekKepsekItem[];
}

export function groupAspekKepsek(list?: AspekKepsekItem[] | null): AspekKepsekGroup[] {
  const sorted = getAspekKepsekList(list);
  const groups: AspekKepsekGroup[] = [];
  const groupMap = new Map<string, AspekKepsekGroup>();

  for (const item of sorted) {
    const key = `${item.noUrut}::${item.uraianTugas}`;
    let group = groupMap.get(key);
    if (!group) {
      group = {
        key,
        komponen: item.komponen || DEFAULT_PKKS_KOMPONEN,
        noUrut: item.noUrut,
        uraianTugas: item.uraianTugas,
        items: [],
      };
      groupMap.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

export function computePkksSummary(
  aspekList: AspekKepsekItem[] | undefined,
  penilaianList: PenilaianKepsekItem[] | undefined
): PkksSummary {
  const sortedAspek = getAspekKepsekList(aspekList);
  const groups = groupAspekKepsek(sortedAspek);
  const scoreMap = new Map<string, number>();

  for (const p of penilaianList || []) {
    if (p.skor !== null && p.skor !== undefined && !Number.isNaN(Number(p.skor))) {
      scoreMap.set(p.idAspek, Number(p.skor));
    }
  }

  let terisi = 0;
  let totalSkor = 0;
  for (const item of sortedAspek) {
    const val = scoreMap.get(item.id);
    if (val !== undefined) {
      terisi += 1;
      totalSkor += val;
    }
  }

  const perTugasScores: Record<string, number> = {};
  for (const g of groups) {
    let sub = 0;
    for (const item of g.items) {
      sub += scoreMap.get(item.id) ?? 0;
    }
    perTugasScores[g.key] = sub;
  }

  const jumlahBukti = sortedAspek.length;
  const skorMaksimal = jumlahBukti * 3;
  const nilai =
    terisi > 0 && skorMaksimal > 0
      ? Number(((totalSkor / skorMaksimal) * 100).toFixed(2))
      : null;

  return {
    jumlahBukti,
    terisi,
    totalSkor,
    skorMaksimal,
    nilai,
    predikat: hitungPredikatPKKS(nilai),
    perTugasScores,
  };
}

