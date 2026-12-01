import React, { useEffect, useState } from 'react';
import { Printer, Check } from 'lucide-react';
import type {
  AppDatabasePayload,
  AspekItem,
  CatatanTahap,
  PenilaianItem,
  TahapSummary,
  TahapSupervisi,
  UserAccount,
} from '../types';
import {
  BK_BAGIAN_SUBTITLES,
  getAspekForGuru,
  hitungPredikat,
  hitungPredikatBK,
  isGuruBK,
  parseAspekDeskripsi,
} from '../types';
import { KopSurat } from './SchoolCrest';
import { exportSupakPdf } from '../utils/pdfExport';

interface SupakSheetViewProps {
  tahap: TahapSupervisi;
  data: AppDatabasePayload;
  user: UserAccount;
  initialGuruId?: string;
}

export function SupakSheetView({
  tahap,
  data,
  user,
  initialGuruId,
}: SupakSheetViewProps) {
  const selectableGuru =
    user.role === 'Guru'
      ? data.guru.filter((g) => g.nip === user.nip || g.namaGuru === user.nama)
      : user.role === 'Pengawas Supervisi'
      ? data.guru.filter((g) => g.supervisor === user.nama)
      : data.guru;

  const [selectedGuruId, setSelectedGuruId] = useState<string>(
    initialGuruId || selectableGuru[0]?.id || ''
  );
  const [bkViewMode, setBkViewMode] = useState<'full' | 'stage'>('full');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (initialGuruId && selectableGuru.some((g) => g.id === initialGuruId)) {
      setSelectedGuruId(initialGuruId);
    } else if (!selectableGuru.some((g) => g.id === selectedGuruId)) {
      setSelectedGuruId(selectableGuru[0]?.id || '');
    }
  }, [initialGuruId, selectableGuru, selectedGuruId]);

  const activeGuru = selectableGuru.find((g) => g.id === selectedGuruId) || null;
  const isBK = isGuruBK(activeGuru?.mataPelajaran);

  const bkPersiapanAspek = isBK
    ? getAspekForGuru(data.aspekPersiapan, 'Persiapan', activeGuru?.mataPelajaran)
    : [];
  const bkPelaksanaanAspek = isBK
    ? getAspekForGuru(data.aspekPelaksanaan, 'Pelaksanaan', activeGuru?.mataPelajaran)
    : [];
  const bkEvaluasiAspek = isBK
    ? getAspekForGuru(data.aspekEvaluasi, 'Evaluasi', activeGuru?.mataPelajaran)
    : [];

  const rawAspekList: AspekItem[] =
    tahap === 'Persiapan'
      ? data.aspekPersiapan
      : tahap === 'Pelaksanaan'
      ? data.aspekPelaksanaan
      : data.aspekEvaluasi;
  const stageAspekList: AspekItem[] = getAspekForGuru(
    rawAspekList,
    tahap,
    activeGuru?.mataPelajaran
  );

  const aspekList: AspekItem[] =
    isBK && bkViewMode === 'full'
      ? [...bkPersiapanAspek, ...bkPelaksanaanAspek, ...bkEvaluasiAspek]
      : stageAspekList;

  const bkStageStartNo =
    !isBK || bkViewMode === 'full'
      ? 1
      : tahap === 'Persiapan'
      ? 1
      : tahap === 'Pelaksanaan'
      ? 1 + bkPersiapanAspek.length
      : 1 + bkPersiapanAspek.length + bkPelaksanaanAspek.length;

  const penilaianMap = new Map<string, PenilaianItem>();
  if (activeGuru) {
    if (isBK && bkViewMode === 'full') {
      data.penilaian
        .filter((p) => p.nipGuru === activeGuru.nip)
        .forEach((p) => {
          penilaianMap.set(p.idAspek, p);
        });
    } else {
      data.penilaian
        .filter((p) => p.nipGuru === activeGuru.nip && p.tahap === tahap)
        .forEach((p) => {
          penilaianMap.set(p.idAspek, p);
        });
    }
  }

  const mergeBkNotes = (field: 'masalah' | 'pemecahan' | 'rencanaTL'): string => {
    if (!activeGuru) return '';
    const entries = (['Persiapan', 'Pelaksanaan', 'Evaluasi'] as const)
      .map((t) => ({
        tahap: t,
        val:
          data.catatanTahap
            .find((c) => c.nipGuru === activeGuru.nip && c.tahap === t)
            ?.[field]?.trim() || '',
      }))
      .filter((e) => e.val.length > 0);
    if (entries.length === 0) return '';
    if (entries.length === 1) return entries[0].val;
    return entries.map((e) => `[${e.tahap}] ${e.val}`).join(' | ');
  };

  const catatanTahap: CatatanTahap | undefined = activeGuru
    ? isBK && bkViewMode === 'full'
      ? {
          nipGuru: activeGuru.nip,
          tahap: 'Evaluasi',
          masalah: mergeBkNotes('masalah'),
          pemecahan: mergeBkNotes('pemecahan'),
          rencanaTL: mergeBkNotes('rencanaTL'),
          penilai: activeGuru.supervisor || '',
          updatedAt: '',
        }
      : data.catatanTahap.find((c) => c.nipGuru === activeGuru.nip && c.tahap === tahap)
    : undefined;

  const maxScale = isBK ? 5 : 4;
  const validScores = isBK ? [1, 2, 3, 4, 5] : [1, 2, 3, 4];

  const textCount = aspekList.filter((a) => a.tipePenilaian === 'teks').length;
  const numericAspeks = aspekList.filter((a) => a.tipePenilaian !== 'teks');
  const mode: TahapSummary['mode'] =
    textCount === aspekList.length && aspekList.length > 0
      ? 'teks'
      : textCount === 0
      ? 'skor'
      : 'campuran';

  let totalSkor = 0;
  let terisi = 0;
  let numericFilled = 0;
  aspekList.forEach((a) => {
    const entry = penilaianMap.get(a.id);
    if (!entry) return;
    if (a.tipePenilaian === 'teks') {
      if (entry.teksRefleksi && entry.teksRefleksi.trim().length > 0) terisi++;
    } else if (entry.skor && validScores.includes(Number(entry.skor))) {
      totalSkor += Number(entry.skor);
      terisi++;
      numericFilled++;
    }
  });

  const skorMaksimal = numericAspeks.length * maxScale;
  const nilaiAkhir =
    skorMaksimal > 0 && numericFilled > 0
      ? Number(((totalSkor / skorMaksimal) * 100).toFixed(1))
      : null;

  const predikat =
    mode === 'teks'
      ? terisi > 0
        ? 'Tuntas (Dialog Refleksi)'
        : 'Belum Diisi'
      : numericFilled > 0
      ? isBK
        ? hitungPredikatBK(nilaiAkhir)
        : hitungPredikat(nilaiAkhir)
      : 'Belum Ada Nilai';

  const summaryObj: TahapSummary = {
    jumlahAspek: aspekList.length,
    terisi,
    totalSkor,
    skorMaksimal,
    nilai: nilaiAkhir,
    predikat,
    mode,
  };

  const groupedAspek: Array<{ kelompok: string; items: Array<{ index: number; item: AspekItem }> }> =
    [];
  aspekList.forEach((item, idx) => {
    const no = (isBK ? bkStageStartNo : 1) + idx;
    const existing = groupedAspek.find((g) => g.kelompok === item.kelompok);
    if (existing) {
      existing.items.push({ index: no, item });
    } else {
      groupedAspek.push({ kelompok: item.kelompok, items: [{ index: no, item }] });
    }
  });

  const stageTitle = isBK
    ? bkViewMode === 'full'
      ? '(BAGIAN I – V: INSTRUMEN SUPERVISI LENGKAP GURU BK)'
      : tahap === 'Persiapan'
      ? '(BAGIAN I & II: ADMINISTRASI PERENCANAAN & ASESMEN BK)'
      : tahap === 'Pelaksanaan'
      ? '(BAGIAN III & IV: PELAKSANAAN LAYANAN & KOLABORASI BK)'
      : '(BAGIAN V: EVALUASI, PELAPORAN & PENGEMBANGAN PROFESIONAL)'
    : tahap === 'Persiapan'
    ? '(PERSIAPAN PEMBELAJARAN)'
    : tahap === 'Pelaksanaan'
    ? '(PELAKSANAAN PEMBELAJARAN)'
    : '(EVALUASI & DIALOG REFLEKSI PEMBELAJARAN)';

  const columnTitle =
    tahap === 'Persiapan'
      ? 'ELEMEN DAN SUB-ELEMEN PERSIAPAN PEMBELAJARAN'
      : tahap === 'Pelaksanaan'
      ? 'ELEMEN DAN SUB-ELEMEN PELAKSANAAN PEMBELAJARAN'
      : 'ELEMEN DAN SUB-ELEMEN EVALUASI PEMBELAJARAN';

  async function handleDownloadPdf() {
    if (!activeGuru) return;
    setDownloading(true);
    try {
      await exportSupakPdf({
        tahap,
        guru: activeGuru,
        aspekList,
        penilaianMap,
        catatanTahap,
        pengaturan: data.pengaturan,
        summary: summaryObj,
        bkFullMode: isBK && bkViewMode === 'full',
        bkStartNumber: isBK ? bkStageStartNo : 1,
      });
    } finally {
      setDownloading(false);
    }
  }

  const p = data.pengaturan;
  const isTextOnly = mode === 'teks';

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">Nilai {tahap}</h3>
          <p className="text-xs text-slate-500">
            {isBK
              ? 'Lembar Instrumen Supervisi Administrasi & Akademik Guru BK (Skala 1–5) siap simpan ke PDF'
              : 'Lembar Instrumen Supervisi Akademis (SUPAK) resmi siap simpan ke PDF'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isBK && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setBkViewMode('full')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  bkViewMode === 'full'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Lengkap (Bagian I–V)
              </button>
              <button
                type="button"
                onClick={() => setBkViewMode('stage')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  bkViewMode === 'stage'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tahap {tahap}
              </button>
            </div>
          )}

          {user.role !== 'Guru' && (
            <select
              aria-label="Pilih Guru"
              value={selectedGuruId}
              onChange={(e) => setSelectedGuruId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="">-- Pilih Guru --</option>
              {selectableGuru.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.namaGuru} ({g.mataPelajaran})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={!activeGuru || downloading}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{downloading ? 'Membuat PDF...' : 'Cetak / Download PDF'}</span>
          </button>
        </div>
      </div>

      {/* Printable Official SUPAK Document */}
      {!activeGuru ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Pilih guru terlebih dahulu untuk menampilkan lembar Nilai {tahap}.
        </div>
      ) : isBK ? (
        /* ==================== INSTRUMENT GURU BK (SKALA 1-5) ==================== */
        <div
          id="supak-print-area"
          className="supak-print-card bg-white border border-slate-300 rounded-xl p-6 sm:p-8 text-black print-only-container"
        >
          <KopSurat pengaturan={p} />

          <div className="border-t-2 border-black mb-3" />

          {/* BANNER */}
          <div className="bg-[#1e3a8a] text-white rounded-xl py-2.5 px-4 text-center mb-4 border border-slate-900">
            <p className="font-extrabold text-sm sm:text-base uppercase tracking-wide">
              INSTRUMEN SUPERVISI ADMINISTRASI &amp; AKADEMIK BIMBINGAN DAN KONSELING (BK)
            </p>
            <p className="font-extrabold text-xs sm:text-sm uppercase tracking-wide">
              &ldquo;LAYANAN BIMBINGAN DAN KONSELING KURIKULUM MERDEKA&rdquo;
            </p>
            <p className="font-bold text-xs sm:text-sm uppercase text-sky-300 mt-0.5">
              SEMESTER {p.semester} TAHUN PELAJARAN {p.tahunPelajaran}
            </p>
            <p className="font-bold text-xs sm:text-sm uppercase text-sky-200 underline mt-0.5">
              {stageTitle}
            </p>
          </div>

          {/* METADATA TABLE */}
          <table className="w-full text-xs sm:text-sm mb-3 border-collapse">
            <tbody>
              <tr>
                <td className="py-1 font-semibold w-36 whitespace-nowrap">Nama Sekolah</td>
                <td className="py-1 pr-4">: {p.namaSekolah}</td>
                <td className="py-1 font-semibold w-36 whitespace-nowrap">Mata Pelajaran</td>
                <td className="py-1">: {activeGuru.mataPelajaran}</td>
              </tr>
              <tr>
                <td className="py-1 font-semibold whitespace-nowrap align-top">Nama Guru BK</td>
                <td className="py-1 pr-4 align-top">
                  <div>: {activeGuru.namaGuru}</div>
                  <div className="font-mono-tabular text-xs pl-2.5 text-slate-700">
                    NIP. {activeGuru.nip || '-'}
                  </div>
                </td>
                <td className="py-1 font-semibold whitespace-nowrap align-top">Tanggal Pelaksanaan</td>
                <td className="py-1 font-mono-tabular align-top">
                  : {activeGuru.tanggalPelaksanaan || p.tanggalPelaksanaanUmum}
                </td>
              </tr>
            </tbody>
          </table>

          {/* TABLES PER BAGIAN */}
          <div className="space-y-4">
            {groupedAspek.map((group) => (
              <div key={group.kelompok} className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <thead>
                    <tr className="bg-[#1e3a8a] text-white">
                      <th colSpan={9} className="border border-slate-700 py-2 px-3 text-left">
                        <div className="font-extrabold text-xs sm:text-sm uppercase tracking-wide">
                          {group.kelompok}
                        </div>
                        {BK_BAGIAN_SUBTITLES[group.kelompok] && (
                          <div className="text-[11px] font-normal italic text-sky-100 mt-0.5">
                            {BK_BAGIAN_SUBTITLES[group.kelompok]}
                          </div>
                        )}
                      </th>
                    </tr>
                    <tr className="bg-slate-100 text-center font-bold text-slate-900">
                      <th rowSpan={2} className="border border-slate-400 py-1.5 px-2 w-9">
                        No
                      </th>
                      <th rowSpan={2} className="border border-slate-400 py-1.5 px-2.5 text-left w-64">
                        Aspek Penilaian &amp; Indikator
                      </th>
                      <th rowSpan={2} className="border border-slate-400 py-1.5 px-2.5 text-left">
                        Bukti Fisik yang Diverifikasi
                      </th>
                      <th colSpan={5} className="border border-slate-400 py-1 px-2">
                        Skala Nilai
                      </th>
                      <th rowSpan={2} className="border border-slate-400 py-1.5 px-2 w-40 text-center">
                        Catatan Supervisor
                      </th>
                    </tr>
                    <tr className="bg-slate-100 text-center font-bold text-slate-900">
                      <th className="border border-slate-400 py-1 w-7">1</th>
                      <th className="border border-slate-400 py-1 w-7">2</th>
                      <th className="border border-slate-400 py-1 w-7">3</th>
                      <th className="border border-slate-400 py-1 w-7">4</th>
                      <th className="border border-slate-400 py-1 w-7">5</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map(({ index, item }) => {
                      const entry = penilaianMap.get(item.id);
                      const val = entry?.skor || 0;
                      const parsed = parseAspekDeskripsi(item.kategoriDeskripsi);
                      return (
                        <tr key={item.id} className="align-top">
                          <td className="border border-slate-400 py-2 px-2 text-center font-mono-tabular">
                            {index}
                          </td>
                          <td className="border border-slate-400 py-2 px-2.5">
                            <div className="font-bold text-slate-900">{item.aspek}</div>
                            {parsed.indikator && (
                              <div className="text-[11px] text-slate-700 mt-0.5 leading-snug">
                                {parsed.indikator}
                              </div>
                            )}
                          </td>
                          <td className="border border-slate-400 py-2 px-2.5">
                            {parsed.buktiFisik.length > 0 ? (
                              <ul className="space-y-0.5 text-[11px] text-slate-800">
                                {parsed.buktiFisik.map((b, bIdx) => (
                                  <li key={bIdx} className="flex items-start gap-1">
                                    <span>•</span>
                                    <span>{b}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-[11px] text-slate-400">-</span>
                            )}
                          </td>
                          {item.tipePenilaian === 'teks' ? (
                            <td colSpan={5} className="border border-slate-400 py-2 px-2.5 text-[11px]">
                              {entry?.teksRefleksi || '-'}
                            </td>
                          ) : (
                            [1, 2, 3, 4, 5].map((s) => (
                              <td
                                key={s}
                                className="border border-slate-400 py-2 text-center font-bold align-middle"
                              >
                                {val === s ? (
                                  <Check className="w-4 h-4 mx-auto text-black stroke-[3]" />
                                ) : null}
                              </td>
                            ))
                          )}
                          <td className="border border-slate-400 py-2 px-2 text-[11px]">
                            {entry?.catatan || ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          {/* REKAPITULASI PENILAIAN KINERJA SUPERVISI */}
          <div className="border-2 border-[#1e3a8a] rounded-lg p-3.5 mt-4 bg-white">
            <p className="font-extrabold text-xs sm:text-sm text-[#1e3a8a] uppercase mb-2.5">
              REKAPITULASI PENILAIAN KINERJA SUPERVISI
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="space-y-2 text-xs">
                <div className="flex items-baseline gap-2">
                  <span className="font-bold">Total skor diperoleh</span>
                  <span className="font-mono-tabular font-bold border-b border-slate-700 px-4 min-w-[70px] text-center">
                    {numericFilled > 0 ? totalSkor : ''}
                  </span>
                  <span className="font-bold font-mono-tabular">/ {skorMaksimal}</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-bold">
                    Nilai Akhir (NA) : Total skor / {skorMaksimal} x 100 =
                  </span>
                  <span className="font-mono-tabular font-bold border-b border-slate-700 px-4 min-w-[70px] text-center">
                    {nilaiAkhir !== null ? nilaiAkhir : ''}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-bold">Kategori Kinerja :</span>
                  <span className="font-bold text-emerald-800 border-b border-slate-700 px-3 min-w-[140px]">
                    {numericFilled > 0 ? predikat : ''}
                  </span>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead>
                  <tr className="bg-sky-100 text-center font-bold text-slate-900">
                    <th className="border border-slate-400 py-1 px-2">Rentang Nilai</th>
                    <th className="border border-slate-400 py-1 px-2">Kategori</th>
                    <th className="border border-slate-400 py-1 px-2 text-left">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 py-1 px-2 text-center font-mono-tabular">
                      91 – 100
                    </td>
                    <td className="border border-slate-400 py-1 px-2 text-center font-semibold">
                      A (Sangat Baik)
                    </td>
                    <td className="border border-slate-400 py-1 px-2">Sangat Memenuhi Standar</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 py-1 px-2 text-center font-mono-tabular">
                      76 – 90
                    </td>
                    <td className="border border-slate-400 py-1 px-2 text-center font-semibold">
                      B (Baik)
                    </td>
                    <td className="border border-slate-400 py-1 px-2">Memenuhi Standar</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 py-1 px-2 text-center font-mono-tabular">
                      61 – 75
                    </td>
                    <td className="border border-slate-400 py-1 px-2 text-center font-semibold">
                      C (Cukup)
                    </td>
                    <td className="border border-slate-400 py-1 px-2">Cukup Memenuhi Standar</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 py-1 px-2 text-center font-mono-tabular">
                      &lt; 60
                    </td>
                    <td className="border border-slate-400 py-1 px-2 text-center font-semibold">
                      D (Kurang)
                    </td>
                    <td className="border border-slate-400 py-1 px-2">Perlu Pembinaan Khusus</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* CATATAN HASIL SUPERVISI KLINIS (POST-CONFERENCE) */}
          <div className="border border-slate-400 rounded-lg p-3.5 mt-4 bg-white text-xs space-y-2.5">
            <p className="font-extrabold text-[#1e3a8a] uppercase border-b border-slate-200 pb-1.5">
              CATATAN HASIL SUPERVISI KLINIS (POST-CONFERENCE)
            </p>
            <div>
              <p className="font-bold text-slate-900">
                1. Indikator yang Sudah Memadai / Kelebihan :
              </p>
              <p className="mt-1 text-slate-800 border-b border-dotted border-slate-400 pb-1 min-h-[22px]">
                {catatanTahap?.masalah || ''}
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-900">
                2. Indikator yang Perlu Ditingkatkan / Kekurangan :
              </p>
              <p className="mt-1 text-slate-800 border-b border-dotted border-slate-400 pb-1 min-h-[22px]">
                {catatanTahap?.pemecahan || ''}
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-900">
                3. Rencana Tindak Lanjut (Action Plan) Pembinaan :
              </p>
              <p className="mt-1 text-slate-800 border-b border-dotted border-slate-400 pb-1 min-h-[22px]">
                {catatanTahap?.rencanaTL || ''}
              </p>
            </div>
          </div>

          {/* SIGNATURES BK (3-POSITION LAYOUT) */}
          <div className="grid grid-cols-2 gap-x-8 text-center text-xs mt-8">
            <div>
              <p>&nbsp;</p>
              <p className="font-bold">Guru BK / Supervisee</p>
              <div className="h-16" />
              <p className="font-bold underline">{activeGuru.namaGuru}</p>
              <p className="font-mono-tabular">NIP. {activeGuru.nip || '-'}</p>
            </div>
            <div>
              <p>{p.tempatTanggalCetak}</p>
              <p className="font-bold">Supervisor / Pengawas Sekolah</p>
              <div className="h-16" />
              <p className="font-bold underline">{activeGuru.supervisor || '-'}</p>
              <p className="font-mono-tabular">NIP. {activeGuru.nipSupervisor || '-'}</p>
            </div>

            <div className="col-span-2 mt-6">
              <p className="font-semibold">Mengetahui,</p>
              <p className="font-bold">Kepala Sekolah</p>
              <div className="h-16" />
              <p className="font-bold underline">{p.namaKepalaSekolah}</p>
              <p className="font-mono-tabular">NIP. {p.nipKepalaSekolah}</p>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== INSTRUMENT MAPEL UMUM (UNCHANGED) ==================== */
        <div
          id="supak-print-area"
          className="supak-print-card bg-white border border-slate-300 rounded-xl p-6 sm:p-8 text-black print-only-container"
        >
          <KopSurat pengaturan={p} />

          <div className="border-t-2 border-black mb-3" />

          {/* BANNER SUPAK */}
          <div className="bg-[#1e3a8a] text-white rounded-xl py-2.5 px-4 text-center mb-4 border border-slate-900">
            <p className="font-extrabold text-sm sm:text-base uppercase tracking-wide">
              INSTRUMEN SUPERVISI AKADEMIS (SUPAK)
            </p>
            <p className="font-extrabold text-xs sm:text-sm uppercase tracking-wide">
              &ldquo;PENDEKATAN PEMBELAJARAN MENDALAM (PM)&rdquo;
            </p>
            <p className="font-bold text-xs sm:text-sm uppercase text-sky-300 mt-0.5">
              SEMESTER {p.semester} TAHUN PELAJARAN {p.tahunPelajaran}
            </p>
            <p className="font-bold text-xs sm:text-sm uppercase text-sky-200 underline mt-0.5">
              {stageTitle}
            </p>
          </div>

          {/* METADATA TABLE */}
          <table className="w-full text-xs sm:text-sm mb-3 border-collapse">
            <tbody>
              <tr>
                <td className="py-1 font-semibold w-36 whitespace-nowrap">Nama Sekolah</td>
                <td className="py-1 pr-4">: {p.namaSekolah}</td>
                <td className="py-1 font-semibold w-36 whitespace-nowrap">Mata Pelajaran</td>
                <td className="py-1">: {activeGuru.mataPelajaran}</td>
              </tr>
              <tr>
                <td className="py-1 font-semibold whitespace-nowrap align-top">Nama Guru</td>
                <td className="py-1 pr-4 align-top">
                  <div>: {activeGuru.namaGuru}</div>
                  <div className="font-mono-tabular text-xs pl-2.5 text-slate-700">
                    NIP. {activeGuru.nip || '-'}
                  </div>
                </td>
                <td className="py-1 font-semibold whitespace-nowrap align-top">Tanggal Pelaksanaan</td>
                <td className="py-1 font-mono-tabular align-top">
                  : {activeGuru.tanggalPelaksanaan || p.tanggalPelaksanaanUmum}
                </td>
              </tr>
            </tbody>
          </table>

          <p className="text-xs font-bold mb-2">
            {isTextOnly
              ? 'PETUNJUK: Evaluasi pasca pelaksanaan diisi dengan Hasil Dialog Refleksi antara Supervisor dan Guru.'
              : 'PETUNJUK: Kolom skor 1–4 diisi sesuai rubrik Kurikulum Merdeka (1 = Kurang, 2 = Cukup, 3 = Baik, 4 = Amat Baik).'}
          </p>

          {/* CHECKLIST / DIALOG REFLEKSI TABLE */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-xs">
              <thead>
                {isTextOnly ? (
                  <tr className="bg-slate-100 text-center font-bold">
                    <th className="border border-black py-1.5 px-2 w-10">NO</th>
                    <th className="border border-black py-1.5 px-2 text-left w-72">
                      {columnTitle}
                    </th>
                    <th className="border border-black py-1.5 px-2 text-left">
                      HASIL DIALOG REFLEKSI (SUPERVISOR &amp; GURU)
                    </th>
                    <th className="border border-black py-1.5 px-2 w-44 text-left">
                      CATATAN ASPEK
                    </th>
                  </tr>
                ) : (
                  <>
                    <tr className="bg-slate-100 text-center font-bold">
                      <th rowSpan={2} className="border border-black py-1.5 px-2 w-10">
                        NO
                      </th>
                      <th rowSpan={2} className="border border-black py-1.5 px-2 text-left">
                        {columnTitle}
                      </th>
                      <th colSpan={4} className="border border-black py-1 px-2">
                        SKOR
                      </th>
                      <th rowSpan={2} className="border border-black py-1.5 px-2 w-44 text-left">
                        CATATAN ASPEK
                      </th>
                    </tr>
                    <tr className="bg-slate-100 text-center font-bold">
                      <th className="border border-black py-1 w-9">1</th>
                      <th className="border border-black py-1 w-9">2</th>
                      <th className="border border-black py-1 w-9">3</th>
                      <th className="border border-black py-1 w-9">4</th>
                    </tr>
                  </>
                )}
              </thead>
              <tbody>
                {groupedAspek.map((group) => (
                  <React.Fragment key={group.kelompok}>
                    <tr className="bg-slate-100 font-bold">
                      <td
                        colSpan={isTextOnly ? 4 : 7}
                        className="border border-black py-1.5 px-2.5 uppercase"
                      >
                        {group.kelompok}
                      </td>
                    </tr>
                    {group.items.map(({ index, item }) => {
                      const entry = penilaianMap.get(item.id);
                      const isTextRow = item.tipePenilaian === 'teks';
                      const val = entry?.skor || 0;
                      return (
                        <tr key={item.id}>
                          <td className="border border-black py-1.5 px-2 text-center font-mono-tabular">
                            {index}
                          </td>
                          <td className="border border-black py-1.5 px-2.5">
                            <div className="font-semibold">{item.aspek}</div>
                            {item.kategoriDeskripsi && (
                              <div className="text-[11px] text-slate-700 mt-0.5">
                                {item.kategoriDeskripsi}
                              </div>
                            )}
                          </td>
                          {isTextOnly ? (
                            <td className="border border-black py-1.5 px-2.5 text-slate-900">
                              {entry?.teksRefleksi || '-'}
                            </td>
                          ) : isTextRow ? (
                            <td
                              colSpan={4}
                              className="border border-black py-1.5 px-2.5 text-slate-900"
                            >
                              <span className="font-semibold text-[11px] block">
                                Dialog Refleksi:
                              </span>
                              {entry?.teksRefleksi || '-'}
                            </td>
                          ) : (
                            [1, 2, 3, 4].map((s) => (
                              <td
                                key={s}
                                className="border border-black py-1.5 text-center font-bold"
                              >
                                {val === s ? (
                                  <Check className="w-4 h-4 mx-auto text-black stroke-[3]" />
                                ) : null}
                              </td>
                            ))
                          )}
                          <td className="border border-black py-1.5 px-2 text-[11px]">
                            {entry?.catatan || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {/* SUMMARY BAR */}
          <div className="border-[1.5px] border-black p-2.5 mt-3 bg-white">
            {isTextOnly ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs sm:text-sm font-bold font-mono-tabular">
                <div>
                  Aspek Terisi : {terisi} / {aspekList.length}
                </div>
                <div>Metode : Dialog Refleksi Manual</div>
                <div>Status : {predikat}</div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs sm:text-sm font-bold font-mono-tabular">
                <div>Jumlah Skor : {totalSkor}</div>
                <div>
                  Aspek Dinilai : {terisi} / {aspekList.length}
                </div>
                <div>Skor Maksimal : {skorMaksimal}</div>
                <div>Nilai : {nilaiAkhir !== null ? `${nilaiAkhir}%` : '0%'}</div>
              </div>
            )}
          </div>

          {/* CATATAN HASIL SUPERVISI */}
          <div className="border border-black p-3 mt-3 bg-slate-50 text-xs space-y-1">
            <p className="font-bold uppercase">CATATAN HASIL SUPERVISI ({tahap.toUpperCase()}):</p>
            <p>
              <strong>1. Masalah yang dihadapi:</strong> {catatanTahap?.masalah || '-'}
            </p>
            <p>
              <strong>2. Pemecahan masalah:</strong> {catatanTahap?.pemecahan || '-'}
            </p>
            <p>
              <strong>3. Rencana tindak lanjut:</strong> {catatanTahap?.rencanaTL || '-'}
            </p>
          </div>

          {/* 4-BLOCK SIGNATURES */}
          <div className="grid grid-cols-2 gap-y-6 gap-x-8 text-center text-xs mt-6">
            <div>
              <p>&nbsp;</p>
              <p className="font-semibold">Supervisor</p>
              <div className="h-14" />
              <p className="font-bold underline">{activeGuru.supervisor || '-'}</p>
              <p className="font-mono-tabular">NIP. {activeGuru.nipSupervisor || '-'}</p>
            </div>
            <div>
              <p>{p.tempatTanggalCetak}</p>
              <p className="font-semibold">Supervisee (Guru)</p>
              <div className="h-14" />
              <p className="font-bold underline">{activeGuru.namaGuru}</p>
              <p className="font-mono-tabular">NIP. {activeGuru.nip || '-'}</p>
            </div>

            <div className="col-span-2 text-center font-semibold -mb-3">Mengetahui,</div>

            <div>
              <p className="font-semibold">Pengawas Sekolah / Pembina</p>
              <div className="h-14" />
              <p className="font-bold underline">{p.namaPengawasSekolah}</p>
              <p className="font-mono-tabular">NIP. {p.nipPengawas}</p>
            </div>
            <div>
              <p className="font-semibold">Kepala Sekolah</p>
              <div className="h-14" />
              <p className="font-bold underline">{p.namaKepalaSekolah}</p>
              <p className="font-mono-tabular">NIP. {p.nipKepalaSekolah}</p>
            </div>
          </div>

          {/* PREDIKAT LEGEND */}
          <div className="border-[1.5px] border-black p-2.5 mt-5 bg-slate-50 text-xs">
            <p className="font-bold">RENTANG SKOR &amp; PREDIKAT KURIKULUM MERDEKA:</p>
            <p className="mt-0.5 font-mono-tabular">
              86–100% = Amat Baik | 71–85% = Baik | 56–70% = Cukup | ≤ 55% = Kurang
            </p>
            <p className="font-bold mt-1 text-emerald-800">Kategori Saat Ini: {predikat}</p>
          </div>
        </div>
      )}
    </div>
  );
}
