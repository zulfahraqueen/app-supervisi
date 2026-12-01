import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Link2,
  Save,
  Upload,
} from 'lucide-react';
import type {
  AppDatabasePayload,
  BerkasKepsekItem,
  PenilaianKepsekItem,
  UserAccount,
} from '../types';
import {
  DEFAULT_PKKS_KOMPONEN,
  SKALA_PKKS,
  computePkksSummary,
  getAspekKepsekList,
  groupAspekKepsek,
  isValidHttpUrl,
} from '../types';
import {
  saveBerkasKepsekClient,
  savePenilaianKepsekClient,
} from '../services/sadigClient';
import { exportPkksKepsekPdf } from '../utils/pdfExport';

interface PkksKepsekViewProps {
  mode: 'upload' | 'nilai';
  data: AppDatabasePayload;
  currentUser: UserAccount;
  ownerUid: string;
  onDataSaved: (updated: AppDatabasePayload | null, message: string) => Promise<void>;
  onError: (message: string) => void;
}

export function PkksKepsekView({
  mode,
  data,
  currentUser,
  ownerUid,
  onDataSaved,
  onError,
}: PkksKepsekViewProps) {
  const aspekList = useMemo(() => getAspekKepsekList(data.aspekKepsek), [data.aspekKepsek]);
  const groups = useMemo(() => groupAspekKepsek(aspekList), [aspekList]);
  const komponenTitle = groups[0]?.komponen || DEFAULT_PKKS_KOMPONEN;

  // === UPLOAD BERKAS (KEPALA SEKOLAH) ===
  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // === PENILAIAN PKKS (PENGAWAS SEKOLAH) ===
  const [skorDrafts, setSkorDrafts] = useState<Record<string, 0 | 1 | 2 | 3 | null>>({});
  const [ketGroupDrafts, setKetGroupDrafts] = useState<Record<string, string>>({});
  const [tanggalPenilaian, setTanggalPenilaian] = useState<string>(
    () =>
      data.penilaianKepsek?.[0]?.tanggalPenilaian ||
      data.pengaturan.tanggalPelaksanaanUmum ||
      new Date().toISOString().slice(0, 10)
  );
  const [penilaiName, setPenilaiName] = useState<string>(
    () =>
      data.penilaianKepsek?.[0]?.penilai ||
      currentUser.nama ||
      data.pengaturan.namaPengawasSekolah ||
      'Pengawas Sekolah'
  );
  const [busy, setBusy] = useState(false);

  const berkasMap = useMemo(() => {
    const map = new Map<string, BerkasKepsekItem>();
    (data.berkasKepsek || []).forEach((b) => map.set(b.idAspek, b));
    return map;
  }, [data.berkasKepsek]);

  const savedPenilaianMap = useMemo(() => {
    const map = new Map<string, PenilaianKepsekItem>();
    (data.penilaianKepsek || []).forEach((p) => map.set(p.idAspek, p));
    return map;
  }, [data.penilaianKepsek]);

  useEffect(() => {
    const nextLinks: Record<string, string> = {};
    const nextNotes: Record<string, string> = {};
    const nextSkors: Record<string, 0 | 1 | 2 | 3 | null> = {};
    const nextKet: Record<string, string> = {};

    aspekList.forEach((a) => {
      const b = berkasMap.get(a.id);
      nextLinks[a.id] = b?.linkDrive || '';
      nextNotes[a.id] = b?.catatanKepsek || '';

      const p = savedPenilaianMap.get(a.id);
      nextSkors[a.id] =
        p && p.skor !== null && p.skor !== undefined ? (Number(p.skor) as 0 | 1 | 2 | 3) : null;
    });

    groups.forEach((g) => {
      const existingKet =
        g.items.map((it) => savedPenilaianMap.get(it.id)?.ket || '').find((k) => k.trim()) || '';
      nextKet[g.key] = existingKet;
    });

    setLinkDrafts(nextLinks);
    setNoteDrafts(nextNotes);
    setSkorDrafts(nextSkors);
    setKetGroupDrafts(nextKet);

    const firstSaved = (data.penilaianKepsek || []).find((p) => p.tanggalPenilaian || p.penilai);
    if (firstSaved?.tanggalPenilaian) {
      setTanggalPenilaian(firstSaved.tanggalPenilaian);
    }
    if (firstSaved?.penilai) {
      setPenilaiName(firstSaved.penilai);
    } else if (currentUser.role === 'Pengawas Sekolah' && currentUser.nama) {
      setPenilaiName(currentUser.nama);
    }
  }, [aspekList, berkasMap, savedPenilaianMap, groups, data.penilaianKepsek, currentUser]);

  const livePenilaianList: PenilaianKepsekItem[] = useMemo(() => {
    return aspekList.map((a) => {
      const g = groups.find((grp) => grp.items.some((it) => it.id === a.id));
      const isFirstInGroup = g ? g.items[0]?.id === a.id : false;
      return {
        id: a.id,
        idAspek: a.id,
        skor: skorDrafts[a.id] ?? null,
        ket: isFirstInGroup && g ? ketGroupDrafts[g.key] || '' : '',
        penilai: penilaiName,
        tanggalPenilaian,
      };
    });
  }, [aspekList, groups, skorDrafts, ketGroupDrafts, penilaiName, tanggalPenilaian]);

  const liveSummary = useMemo(
    () => computePkksSummary(aspekList, livePenilaianList),
    [aspekList, livePenilaianList]
  );

  const savedSummary = useMemo(
    () => computePkksSummary(aspekList, data.penilaianKepsek),
    [aspekList, data.penilaianKepsek]
  );

  const uploadedCount = useMemo(
    () =>
      aspekList.filter((a) => isValidHttpUrl((linkDrafts[a.id] || '').trim())).length,
    [aspekList, linkDrafts]
  );

  async function handleSaveBerkas(e: React.FormEvent) {
    e.preventDefault();
    for (const a of aspekList) {
      const raw = (linkDrafts[a.id] || '').trim();
      if (raw && !isValidHttpUrl(raw)) {
        onError(
          `Tautan bukti ${a.noUrut}.${a.kodeBukti} (${a.namaBukti}) harus diawali http:// atau https://.`
        );
        return;
      }
    }
    setBusy(true);
    try {
      const items = aspekList.map((a) => ({
        idAspek: a.id,
        linkDrive: (linkDrafts[a.id] || '').trim(),
        catatanKepsek: (noteDrafts[a.id] || '').trim(),
      }));
      const updated = await saveBerkasKepsekClient({
        items,
        directoryUsers: data.users,
        ownerUid,
        actorEmail: currentUser.email || '',
      });
      await onDataSaved(
        updated,
        `Tautan berkas PKKS berhasil disimpan (${items.filter((i) => i.linkDrive).length}/${aspekList.length} bukti terunggah).`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan berkas PKKS.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePenilaian(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setBusy(true);
    try {
      const items = aspekList.map((a) => {
        const g = groups.find((grp) => grp.items.some((it) => it.id === a.id));
        const isFirst = g ? g.items[0]?.id === a.id : true;
        return {
          idAspek: a.id,
          skor: skorDrafts[a.id] ?? null,
          ket: isFirst && g ? (ketGroupDrafts[g.key] || '').trim() : '',
        };
      });
      const updated = await savePenilaianKepsekClient({
        penilai: penilaiName.trim() || currentUser.nama || 'Pengawas Sekolah',
        tanggalPenilaian: tanggalPenilaian || new Date().toISOString().slice(0, 10),
        items,
        directoryUsers: data.users,
        ownerUid,
        actorEmail: currentUser.email || '',
      });
      await onDataSaved(
        updated,
        `Penilaian PKKS Kepala Sekolah berhasil disimpan (Nilai: ${
          liveSummary.nilai !== null ? liveSummary.nilai.toFixed(1) : '0.0'
        }).`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan penilaian PKKS.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadPdf() {
    try {
      await exportPkksKepsekPdf({
        aspekKepsek: aspekList,
        berkasKepsek: data.berkasKepsek || [],
        penilaianKepsek: livePenilaianList,
        pengaturan: data.pengaturan,
        summary: liveSummary,
        tanggalPenilaian,
        penilai: penilaiName,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membuat PDF PKKS.');
    }
  }

  // ============================================================================
  // MODE: KEPALA SEKOLAH -> UPLOAD BERKAS PKKS
  // ============================================================================
  if (mode === 'upload') {
    return (
      <form onSubmit={handleSaveBerkas} className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider">
              <Upload className="w-4 h-4" />
              <span>Upload Berkas Kinerja Kepala Sekolah (PKKS)</span>
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 mt-1">
              {data.pengaturan.namaKepalaSekolah}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              NIP. {data.pengaturan.nipKepalaSekolah || '-'} · {data.pengaturan.namaSekolah}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-right">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Kelengkapan Tautan</p>
              <p className="text-base font-extrabold font-mono-tabular text-slate-900">
                {uploadedCount} / {aspekList.length} Berkas
              </p>
            </div>
            {savedSummary.terisi > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2 text-right">
                <p className="text-[11px] font-semibold text-emerald-700 uppercase">
                  Hasil Nilai Pengawas
                </p>
                <p className="text-base font-extrabold font-mono-tabular text-emerald-800">
                  {savedSummary.nilai !== null ? savedSummary.nilai.toFixed(1) : '-'} ({savedSummary.predikat})
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <FileDown className="w-4 h-4" />
              <span>Unduh PDF PKKS</span>
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{busy ? 'Menyimpan...' : 'Simpan Semua Berkas'}</span>
            </button>
          </div>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-emerald-900">{komponenTitle}</p>
          <p className="text-[11px] text-emerald-800">
            Tempelkan tautan Google Drive/dokumen (<span className="font-mono-tabular">https://...</span>) sesuai instrumen yang ditetapkan Admin agar dapat diperiksa Pengawas Sekolah.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-emerald-100/80 border-b border-slate-300 text-xs font-bold text-slate-900">
                  <th className="py-3 px-3 w-12 text-center border-r border-slate-300">No</th>
                  <th className="py-3 px-4 w-72 border-r border-slate-300">Uraian Tugas</th>
                  <th className="py-3 px-4 border-r border-slate-300" colSpan={2}>
                    Bukti yang Teridentifikasi
                  </th>
                  <th className="py-3 px-4 w-[360px] border-r border-slate-300">
                    Tautan Berkas (Upload Link)
                  </th>
                  <th className="py-3 px-4 w-44 text-center">Penilaian Pengawas</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {groups.map((group) => {
                  const groupKet =
                    group.items
                      .map((it) => savedPenilaianMap.get(it.id)?.ket || '')
                      .find((k) => k.trim()) || '';

                  return group.items.map((item, idx) => {
                    const urlVal = linkDrafts[item.id] || '';
                    const validUrl = isValidHttpUrl(urlVal);
                    const scored = savedPenilaianMap.get(item.id);
                    const hasScore =
                      scored && scored.skor !== null && scored.skor !== undefined;

                    return (
                      <tr
                        key={item.id}
                        className="border-b border-slate-200 hover:bg-slate-50/60 align-top"
                      >
                        {idx === 0 && (
                          <>
                            <td
                              rowSpan={group.items.length}
                              className="py-3.5 px-3 text-center font-bold font-mono-tabular text-slate-900 border-r border-slate-200 bg-slate-50/40"
                            >
                              {group.noUrut}
                            </td>
                            <td
                              rowSpan={group.items.length}
                              className="py-3.5 px-4 font-semibold text-slate-800 border-r border-slate-200 bg-slate-50/40 leading-relaxed"
                            >
                              {group.uraianTugas}
                            </td>
                          </>
                        )}
                        <td className="py-3 px-2.5 w-10 text-center font-bold text-slate-700 border-r border-slate-200">
                          {item.kodeBukti}.
                        </td>
                        <td className="py-3 px-3.5 text-slate-800 font-medium border-r border-slate-200">
                          {item.namaBukti}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-200">
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="url"
                                value={urlVal}
                                onChange={(e) =>
                                  setLinkDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                placeholder="https://drive.google.com/..."
                                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                              />
                            </div>
                            {validUrl ? (
                              <a
                                href={urlVal.trim()}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Buka</span>
                              </a>
                            ) : (
                              <span className="text-[11px] font-medium text-slate-400 px-1.5 shrink-0">
                                Kosong
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {hasScore ? (
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono-tabular text-xs font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                Skor: {scored.skor} / 3
                              </span>
                              {idx === 0 && groupKet && (
                                <span className="text-[11px] text-slate-600 line-clamp-2 max-w-[160px]">
                                  {groupKet}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Belum dinilai</span>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'Menyimpan...' : 'Simpan Semua Berkas PKKS'}</span>
          </button>
        </div>
      </form>
    );
  }

  // ============================================================================
  // MODE: PENGAWAS SEKOLAH -> PENILAIAN KINERJA KEPALA SEKOLAH (PKKS)
  // ============================================================================
  return (
    <form onSubmit={handleSavePenilaian} className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider">
            <Award className="w-4 h-4" />
            <span>Penilaian Kinerja Kepala Sekolah (PKKS)</span>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 mt-1">
            Instrumen Evaluasi oleh Pengawas Sekolah
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik tombol <span className="font-semibold text-emerald-700">Lihat Berkas</span> untuk meninjau tautan bukti Kepala Sekolah terlebih dahulu sebelum memberikan skor (0–3).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh PDF PKKS</span>
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'Menyimpan...' : 'Simpan Penilaian PKKS'}</span>
          </button>
        </div>
      </div>

      {/* Header Identitas Kepala Sekolah sesuai format Instrumen */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="text-center border-b border-slate-200 pb-3">
          <p className="text-sm font-extrabold tracking-wide text-slate-900 uppercase">
            INSTRUMEN
          </p>
          <h4 className="text-base font-extrabold tracking-wide text-slate-900 uppercase">
            PENILAIAN KINERJA KEPALA SEKOLAH/MADRASAH
          </h4>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <div className="grid grid-cols-[160px_12px_1fr] items-center">
              <span className="font-semibold text-slate-700">Nama Kepala Sekolah</span>
              <span className="font-bold text-slate-500">:</span>
              <span className="font-bold text-slate-900">
                {data.pengaturan.namaKepalaSekolah || '-'}
              </span>
            </div>
            <div className="grid grid-cols-[160px_12px_1fr] items-center">
              <span className="font-semibold text-slate-700">Nomor Induk Pegawai</span>
              <span className="font-bold text-slate-500">:</span>
              <span className="font-mono-tabular text-slate-800">
                {data.pengaturan.nipKepalaSekolah || '-'}
              </span>
            </div>
            <div className="grid grid-cols-[160px_12px_1fr] items-center">
              <span className="font-semibold text-slate-700">Unit Kerja</span>
              <span className="font-bold text-slate-500">:</span>
              <span className="font-semibold text-slate-800">
                {data.pengaturan.namaSekolah || '-'}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-[140px_12px_1fr] items-center">
              <label className="font-semibold text-slate-700">Tanggal Penilaian</label>
              <span className="font-bold text-slate-500">:</span>
              <input
                type="date"
                value={tanggalPenilaian}
                onChange={(e) => setTanggalPenilaian(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="grid grid-cols-[140px_12px_1fr] items-center">
              <label className="font-semibold text-slate-700">Penilai (Pengawas)</label>
              <span className="font-bold text-slate-500">:</span>
              <input
                type="text"
                value={penilaiName}
                onChange={(e) => setPenilaiName(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="grid grid-cols-[140px_12px_1fr] items-center">
              <span className="font-semibold text-slate-700">Berkas Terunggah</span>
              <span className="font-bold text-slate-500">:</span>
              <span className="text-xs font-bold font-mono-tabular text-emerald-700">
                {uploadedCount} dari {aspekList.length} bukti tersedia
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Skala Rubrik Legend */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-800">{komponenTitle}</span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          {SKALA_PKKS.map((s) => (
            <span key={s.skor} className="inline-flex items-center gap-1">
              <strong className="font-mono-tabular text-slate-900">{s.label}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Tabel Instrumen PKKS */}
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-emerald-100 text-slate-900 text-xs font-extrabold border-b border-slate-400">
                <th rowSpan={2} className="py-2.5 px-3 w-11 text-center border-r border-slate-400">
                  NO
                </th>
                <th rowSpan={2} className="py-2.5 px-3.5 w-64 border-r border-slate-400">
                  URAIAN TUGAS
                </th>
                <th
                  rowSpan={2}
                  colSpan={2}
                  className="py-2.5 px-3.5 text-center border-r border-slate-400"
                >
                  <div>BUKTI YANG TERIDENTIFIKASI</div>
                  <div className="text-[10px] font-medium text-slate-700 mt-0.5">
                    (Tinjau tautan berkas & pilih skor 0–3)
                  </div>
                </th>
                <th
                  colSpan={4}
                  className="py-1.5 px-2 text-center border-b border-r border-slate-400"
                >
                  SKOR
                </th>
                <th rowSpan={2} className="py-2.5 px-3 w-24 text-center border-r border-slate-400">
                  JUMLAH SKOR
                </th>
                <th rowSpan={2} className="py-2.5 px-3.5 w-52 text-center">
                  KET
                </th>
              </tr>
              <tr className="bg-emerald-100 text-slate-900 text-xs font-extrabold border-b border-slate-400">
                {([0, 1, 2, 3] as const).map((n) => (
                  <th
                    key={n}
                    className="py-1.5 px-2 w-10 text-center font-mono-tabular border-r border-slate-400"
                  >
                    {n}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-sm">
              {groups.map((group, gIdx) => (
                <React.Fragment key={group.key}>
                  {group.items.map((item, idx) => {
                    const berkas = berkasMap.get(item.id);
                    const url = (berkas?.linkDrive || '').trim();
                    const hasValidLink = isValidHttpUrl(url);
                    const selected = skorDrafts[item.id] ?? null;

                    return (
                      <tr
                        key={item.id}
                        className="border-b border-slate-300 hover:bg-slate-50/70 align-middle"
                      >
                        {idx === 0 && (
                          <>
                            <td
                              rowSpan={group.items.length}
                              className="py-3 px-3 text-center font-bold font-mono-tabular text-slate-900 border-r border-slate-300 align-top"
                            >
                              {group.noUrut}
                            </td>
                            <td
                              rowSpan={group.items.length}
                              className="py-3 px-3.5 font-semibold text-slate-800 border-r border-slate-300 align-top leading-relaxed"
                            >
                              {group.uraianTugas}
                            </td>
                          </>
                        )}
                        <td className="py-2.5 px-2 w-9 text-center font-bold text-slate-700 border-r border-slate-300">
                          {item.kodeBukti}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-300">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-slate-800 font-medium leading-snug">
                              {item.namaBukti}
                            </span>
                            {hasValidLink ? (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold shrink-0"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Lihat Berkas</span>
                              </a>
                            ) : (
                              <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 shrink-0">
                                Belum diunggah
                              </span>
                            )}
                          </div>
                        </td>

                        {([0, 1, 2, 3] as const).map((scoreOption) => {
                          const isChecked = selected === scoreOption;
                          return (
                            <td
                              key={scoreOption}
                              className="p-1 text-center border-r border-slate-300"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setSkorDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: isChecked ? null : scoreOption,
                                  }))
                                }
                                title={`Pilih skor ${scoreOption}`}
                                aria-label={`Skor ${scoreOption} untuk ${item.namaBukti}`}
                                className={`w-8 h-8 mx-auto rounded-md flex items-center justify-center font-mono-tabular text-xs font-bold transition-colors border ${
                                  isChecked
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-white text-slate-500 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50'
                                }`}
                              >
                                {isChecked ? <Check className="w-4 h-4 stroke-[3]" /> : scoreOption}
                              </button>
                            </td>
                          );
                        })}

                        {idx === 0 && (
                          <>
                            <td
                              rowSpan={group.items.length}
                              className="py-3 px-2 text-center font-extrabold font-mono-tabular text-base text-slate-900 border-r border-slate-300 bg-slate-50/40"
                            >
                              {liveSummary.perTugasScores[group.key] ?? 0}
                            </td>
                            <td
                              rowSpan={group.items.length}
                              className="p-2 align-top bg-slate-50/40"
                            >
                              <textarea
                                rows={Math.max(3, group.items.length + 1)}
                                value={ketGroupDrafts[group.key] || ''}
                                onChange={(e) =>
                                  setKetGroupDrafts((prev) => ({
                                    ...prev,
                                    [group.key]: e.target.value,
                                  }))
                                }
                                placeholder="Catatan / keterangan pengawas..."
                                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 resize-y"
                              />
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                  {gIdx < groups.length - 1 && (
                    <tr className="bg-slate-100 h-2 border-b border-slate-300">
                      <td colSpan={10} />
                    </tr>
                  )}
                </React.Fragment>
              ))}

              {/* Summary Footer Rows sesuai gambar */}
              <tr className="bg-slate-50 border-t-2 border-slate-400 border-b border-slate-300">
                <td colSpan={8} className="py-3 px-4 text-center font-extrabold text-slate-900 border-r border-slate-300">
                  Jumlah Skor
                </td>
                <td className="py-3 px-3 text-center font-extrabold font-mono-tabular text-base text-slate-900 border-r border-slate-300">
                  {liveSummary.totalSkor}
                </td>
                <td className="py-3 px-3 text-center text-xs font-semibold text-slate-600">
                  {liveSummary.terisi} / {liveSummary.jumlahBukti} terisi (Maks {liveSummary.skorMaksimal})
                </td>
              </tr>
              <tr className="bg-emerald-50/70 border-b border-slate-400">
                <td colSpan={8} className="py-3 px-4 text-center font-extrabold text-slate-900 border-r border-slate-300">
                  Nilai = Jumlah skor : skor maksimal x 100
                </td>
                <td className="py-3 px-3 text-center font-extrabold font-mono-tabular text-lg text-emerald-800 border-r border-slate-300">
                  {liveSummary.nilai !== null ? liveSummary.nilai.toFixed(1) : '0.0'}
                </td>
                <td className="py-3 px-3 text-center">
                  <span className="inline-block px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-bold">
                    {liveSummary.predikat}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Rumus Penilaian: <span className="font-mono-tabular font-semibold text-slate-700">({liveSummary.totalSkor} / {liveSummary.skorMaksimal}) × 100 = {liveSummary.nilai !== null ? liveSummary.nilai.toFixed(2) : '0.00'}</span>
        </p>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh PDF PKKS</span>
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'Menyimpan...' : 'Simpan Penilaian PKKS'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
