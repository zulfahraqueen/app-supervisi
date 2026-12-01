import { auth } from '../firebase';
import type {
  AppDatabasePayload,
  AspekItem,
  AspekKepsekItem,
  BerkasKepsekItem,
  GuruRecord,
  KelengkapanBerkas,
  PengaturanSekolah,
  PenilaianKepsekItem,
  PoinBerkasItem,
  StatusBerkas,
  StatusPoinBerkas,
  TahapSupervisi,
  TargetMapelAspek,
  TipePenilaianAspek,
  UserAccount,
  UserRole,
} from '../types';
import {
  DEFAULT_ASPEK_KEPSEK,
  DEFAULT_BK_ASPEK_EVALUASI,
  DEFAULT_BK_ASPEK_PELAKSANAAN,
  DEFAULT_BK_ASPEK_PERSIAPAN,
  DEFAULT_PKKS_KOMPONEN,
  DEFAULT_POIN_BERKAS,
  OBSOLETE_BK_ASPEK_IDS,
  getAspekForGuru,
  hasLegacyBkTemplate,
  isValidHttpUrl,
  resolveAspekTargetMapel,
} from '../types';
import {
  buildRekap,
  bulkImportGuruFs,
  createDefaultSeedData,
  deleteAspekFs,
  deleteAspekKepsekFs,
  deleteDirectoryUserFs,
  deleteGuruFs,
  deletePoinBerkasFs,
  saveAspekFs,
  saveAspekKepsekFs,
  saveBerkasKepsekFs,
  saveDirectoryUserFs,
  saveGuruFs,
  savePengaturanFs,
  savePenilaianFs,
  savePenilaianKepsekFs,
  savePoinBerkasFs,
  seedAspekKepsekFs,
  seedBkAspekFs,
  uploadBerkasGuruFs,
  verifikasiKepsekFs,
} from './firestoreDb';
import {
  bulkImportGuruSb,
  deleteAspekKepsekSb,
  deleteAspekSb,
  deleteDirectoryUserSb,
  deleteGuruSb,
  deletePoinBerkasSb,
  fetchSupabaseState,
  isSupabaseConfigured,
  loginWithSupabase,
  saveAspekKepsekSb,
  saveAspekSb,
  saveBerkasKepsekSb,
  saveDirectoryUserSb,
  saveGuruSb,
  savePengaturanSb,
  savePenilaianKepsekSb,
  savePenilaianSb,
  savePoinBerkasSb,
  seedAspekKepsekSb,
  seedBkAspekSb,
  uploadBerkasGuruSb,
  verifikasiKepsekSb,
} from './supabaseDb';
import {
  bulkImportGuruGas,
  deleteAspekGas,
  deleteAspekKepsekGas,
  deleteDirectoryUserGas,
  deleteGuruGas,
  deletePoinBerkasGas,
  fetchGasState,
  isGasConfigured,
  loginWithGas,
  quickLoginGas,
  saveAspekGas,
  saveAspekKepsekGas,
  saveBerkasKepsekGas,
  saveDirectoryUserGas,
  saveGuruGas,
  savePengaturanGas,
  savePenilaianGas,
  savePenilaianKepsekGas,
  savePoinBerkasGas,
  seedAspekKepsekGas,
  seedBkAspekGas,
  uploadBerkasGuruGas,
  verifikasiKepsekGas,
} from './gasDb';

const LOCAL_STORAGE_KEY = 'sadig_local_db_v1';
const BRANDING_CACHE_KEY = 'sadig_public_branding_v1';

export interface PublicBranding {
  namaSekolah: string;
  logoKiri: string;
  logoKanan: string;
}

export function saveBrandingCache(pengaturan?: Partial<PengaturanSekolah> | null): void {
  if (!pengaturan) return;
  try {
    const payload: PublicBranding = {
      namaSekolah: pengaturan.namaSekolah || '',
      logoKiri: pengaturan.logoKiri || '',
      logoKanan: pengaturan.logoKanan || '',
    };
    localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedBranding(): PublicBranding | null {
  try {
    const raw = localStorage.getItem(BRANDING_CACHE_KEY);
    if (raw) {
      return JSON.parse(raw) as PublicBranding;
    }
  } catch {
    // ignore
  }
  const db = loadLocalDb();
  return {
    namaSekolah: db.pengaturan.namaSekolah,
    logoKiri: db.pengaturan.logoKiri || '',
    logoKanan: db.pengaturan.logoKanan || '',
  };
}

type LocalDb = ReturnType<typeof createDefaultSeedData>;

function upsertDefaultBkStage(list: AspekItem[], defaults: AspekItem[]): boolean {
  let changed = false;
  const defaultMap = new Map(defaults.map((d) => [d.id, d]));

  // Remove obsolete legacy BK IDs (BK_E6, BK_E7)
  for (let i = list.length - 1; i >= 0; i--) {
    if ((OBSOLETE_BK_ASPEK_IDS as readonly string[]).includes(list[i].id)) {
      list.splice(i, 1);
      changed = true;
    }
  }

  defaults.forEach((def) => {
    const idx = list.findIndex((a) => a.id === def.id);
    if (idx === -1) {
      list.push({ ...def });
      changed = true;
    } else if (
      list[idx].kelompok !== def.kelompok ||
      list[idx].aspek !== def.aspek ||
      list[idx].kategoriDeskripsi !== def.kategoriDeskripsi ||
      list[idx].tipePenilaian !== def.tipePenilaian
    ) {
      list[idx] = { ...def };
      changed = true;
    }
  });

  // Keep any custom user-added BK_* aspects that are not part of default IDs
  list.sort((a, b) => {
    const da = defaultMap.get(a.id)?.orderIndex ?? a.orderIndex ?? 999;
    const db = defaultMap.get(b.id)?.orderIndex ?? b.orderIndex ?? 999;
    return da - db;
  });

  return changed;
}

function mergeDefaultBkAspects(db: LocalDb): boolean {
  let changed = false;
  const hasAnyBk =
    db.aspekPersiapan.some((a) => resolveAspekTargetMapel(a) === 'BK') ||
    db.aspekPelaksanaan.some((a) => resolveAspekTargetMapel(a) === 'BK') ||
    db.aspekEvaluasi.some((a) => resolveAspekTargetMapel(a) === 'BK');

  if (
    !hasAnyBk ||
    hasLegacyBkTemplate(db.aspekPersiapan, db.aspekPelaksanaan, db.aspekEvaluasi)
  ) {
    if (upsertDefaultBkStage(db.aspekPersiapan, DEFAULT_BK_ASPEK_PERSIAPAN)) changed = true;
    if (upsertDefaultBkStage(db.aspekPelaksanaan, DEFAULT_BK_ASPEK_PELAKSANAAN)) changed = true;
    if (upsertDefaultBkStage(db.aspekEvaluasi, DEFAULT_BK_ASPEK_EVALUASI)) changed = true;
  }

  if (!Array.isArray(db.poinBerkas) || db.poinBerkas.length === 0) {
    db.poinBerkas = DEFAULT_POIN_BERKAS.map((p) => ({ ...p }));
    changed = true;
  }
  if (!Array.isArray(db.aspekKepsek) || db.aspekKepsek.length === 0) {
    db.aspekKepsek = DEFAULT_ASPEK_KEPSEK.map((a) => ({ ...a }));
    changed = true;
  }
  if (!Array.isArray(db.berkasKepsek)) {
    db.berkasKepsek = [];
    changed = true;
  }
  if (!Array.isArray(db.penilaianKepsek)) {
    db.penilaianKepsek = [];
    changed = true;
  }
  return changed;
}

function normalizePayload(payload: AppDatabasePayload): AppDatabasePayload {
  return {
    ...payload,
    poinBerkas:
      Array.isArray(payload.poinBerkas) && payload.poinBerkas.length > 0
        ? payload.poinBerkas
        : DEFAULT_POIN_BERKAS.map((p) => ({ ...p })),
    aspekKepsek:
      Array.isArray(payload.aspekKepsek) && payload.aspekKepsek.length > 0
        ? payload.aspekKepsek
        : DEFAULT_ASPEK_KEPSEK.map((a) => ({ ...a })),
    berkasKepsek: Array.isArray(payload.berkasKepsek) ? payload.berkasKepsek : [],
    penilaianKepsek: Array.isArray(payload.penilaianKepsek) ? payload.penilaianKepsek : [],
  };
}

function loadLocalDb(): LocalDb {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDb;
      if (mergeDefaultBkAspects(parsed)) {
        saveLocalDb(parsed);
      }
      return parsed;
    }
  } catch {
    // ignore corrupted local storage
  }
  const seed = createDefaultSeedData();
  saveLocalDb(seed);
  return seed;
}

function saveLocalDb(db: LocalDb): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

function toPayload(db: LocalDb): AppDatabasePayload {
  return {
    ...db,
    rekap: buildRekap(
      db.guru,
      db.aspekPersiapan,
      db.aspekPelaksanaan,
      db.aspekEvaluasi,
      db.penilaian
    ),
  };
}

async function tryFetchJson<T>(
  url: string,
  options?: RequestInit
): Promise<{ ok: boolean; status: number; json?: T; networkUnavailable?: boolean }> {
  try {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, status: res.status, networkUnavailable: true };
    }
    const json = (await res.json()) as T;
    return { ok: res.ok, status: res.status, json };
  } catch {
    return { ok: false, status: 0, networkUnavailable: true };
  }
}

export async function loginWithCredentials(
  identifier: string,
  password: string
): Promise<{ success: boolean; user?: UserAccount; message?: string }> {
  if (isGasConfigured()) {
    return loginWithGas(identifier, password);
  }
  if (isSupabaseConfigured()) {
    return loginWithSupabase(identifier, password);
  }
  const remote = await tryFetchJson<{ success: boolean; user?: UserAccount; message?: string }>(
    '/api/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    return remote.json;
  }

  // Fallback to local database (for static Vercel deployment)
  const db = loadLocalDb();
  const normalizedId = identifier.trim().toLowerCase().replace(/\s+/g, '');
  const matched = db.users.find(
    (u) =>
      (u.username.toLowerCase() === identifier.trim().toLowerCase() ||
        u.nip.replace(/\s+/g, '').toLowerCase() === normalizedId) &&
      u.password === password.trim()
  );
  if (!matched) {
    return { success: false, message: 'Username/NIP atau kata sandi tidak cocok.' };
  }
  return { success: true, user: matched };
}

export async function quickLoginByRole(
  role: UserRole
): Promise<{ success: boolean; user?: UserAccount; message?: string }> {
  if (isGasConfigured()) {
    return quickLoginGas(role);
  }
  const remote = await tryFetchJson<{ success: boolean; user?: UserAccount; message?: string }>(
    '/api/quick-login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    return remote.json;
  }

  const db = loadLocalDb();
  const matched = db.users.find((u) => u.role === role);
  if (!matched) {
    return { success: false, message: `Akun dengan role ${role} tidak ditemukan.` };
  }
  return { success: true, user: matched };
}

export async function fetchLocalOrServerState(): Promise<AppDatabasePayload> {
  if (isGasConfigured()) {
    const payload = normalizePayload(await fetchGasState());
    saveBrandingCache(payload.pengaturan);
    return payload;
  }
  if (isSupabaseConfigured()) {
    const payload = normalizePayload(await fetchSupabaseState());
    saveBrandingCache(payload.pengaturan);
    return payload;
  }
  const remote = await tryFetchJson<AppDatabasePayload>('/api/state');
  if (!remote.networkUnavailable && remote.ok && remote.json) {
    const payload = normalizePayload(remote.json);
    saveBrandingCache(payload.pengaturan);
    return payload;
  }
  const payload = normalizePayload(toPayload(loadLocalDb()));
  saveBrandingCache(payload.pengaturan);
  return payload;
}

export async function saveGuruClient(
  input: Partial<GuruRecord>,
  directoryUsers: UserAccount[],
  existingGuru: GuruRecord[],
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await saveGuruFs(input, directoryUsers, existingGuru, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return saveGuruGas(input);
  }
  if (isSupabaseConfigured()) {
    return saveGuruSb(input, directoryUsers);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/guru',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan data guru.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const spv = db.users.find((u) => u.nama === input.supervisor);
  if (input.id) {
    const idx = db.guru.findIndex((g) => g.id === input.id);
    if (idx !== -1) {
      db.guru[idx] = {
        ...db.guru[idx],
        nip: (input.nip || '').trim(),
        namaGuru: (input.namaGuru || '').trim(),
        mataPelajaran: (input.mataPelajaran || '').trim(),
        tanggalPelaksanaan: input.tanggalPelaksanaan || db.guru[idx].tanggalPelaksanaan,
        supervisor: input.supervisor || '',
        nipSupervisor: spv?.nip || '',
        guruEmail: input.guruEmail || db.guru[idx].guruEmail || '',
      };
    }
  } else {
    db.guru.push({
      id: `G${Date.now()}`,
      nip: (input.nip || '').trim(),
      namaGuru: (input.namaGuru || '').trim(),
      mataPelajaran: (input.mataPelajaran || '').trim(),
      tanggalPelaksanaan: input.tanggalPelaksanaan || db.pengaturan.tanggalPelaksanaanUmum,
      supervisor: input.supervisor || '',
      nipSupervisor: spv?.nip || '',
      statusBerkas: 'Belum Dicek',
      kelengkapanBerkas: 'Belum Ada',
      linkDriveBerkas: '',
      catatanKepsek: '',
      guruEmail: input.guruEmail || '',
    });
  }
  saveLocalDb(db);
  return toPayload(db);
}

export async function bulkImportGuruClient(
  items: Array<Partial<GuruRecord>>,
  directoryUsers: UserAccount[],
  existingGuru: GuruRecord[],
  defaultDate: string,
  ownerUid: string
): Promise<{ data: AppDatabasePayload | null; count?: number }> {
  if (auth.currentUser) {
    const count = await bulkImportGuruFs(items, directoryUsers, existingGuru, defaultDate, ownerUid);
    return { data: null, count };
  }
  if (isGasConfigured()) {
    return bulkImportGuruGas(items, defaultDate);
  }
  if (isSupabaseConfigured()) {
    return bulkImportGuruSb(items, directoryUsers, defaultDate);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/guru/bulk',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal mengimpor CSV.');
    }
    return { data: remote.json.data || null };
  }

  const db = loadLocalDb();
  let added = 0;
  items.forEach((item, index) => {
    if (!item.namaGuru?.trim() || !item.mataPelajaran?.trim()) return;
    const nip = item.nip?.trim() || `19900101 202001 1 ${String(index + 10).padStart(3, '0')}`;
    const spvUser = db.users.find((u) => u.nama === item.supervisor);
    db.guru.push({
      id: `G${Date.now()}_${index}`,
      nip,
      namaGuru: item.namaGuru.trim(),
      mataPelajaran: item.mataPelajaran.trim(),
      tanggalPelaksanaan: item.tanggalPelaksanaan?.trim() || defaultDate,
      supervisor: item.supervisor?.trim() || '',
      nipSupervisor: spvUser?.nip || '',
      statusBerkas: 'Belum Dicek',
      kelengkapanBerkas: 'Belum Ada',
      linkDriveBerkas: '',
      catatanKepsek: '',
    });
    added++;
  });
  saveLocalDb(db);
  return { data: toPayload(db), count: added };
}

export async function deleteGuruClient(id: string): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await deleteGuruFs(id);
    return null;
  }
  if (isGasConfigured()) {
    return deleteGuruGas(id);
  }
  if (isSupabaseConfigured()) {
    return deleteGuruSb(id);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    `/api/guru/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menghapus data guru.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const target = db.guru.find((g) => g.id === id);
  db.guru = db.guru.filter((g) => g.id !== id);
  if (target) {
    db.penilaian = db.penilaian.filter((p) => p.nipGuru !== target.nip);
    db.catatanTahap = db.catatanTahap.filter((c) => c.nipGuru !== target.nip);
  }
  saveLocalDb(db);
  return toPayload(db);
}

export async function uploadBerkasGuruClient(
  idGuru: string,
  linkDriveBerkas: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await uploadBerkasGuruFs(idGuru, linkDriveBerkas);
    return null;
  }
  if (isGasConfigured()) {
    return uploadBerkasGuruGas(idGuru, linkDriveBerkas);
  }
  if (isSupabaseConfigured()) {
    return uploadBerkasGuruSb(idGuru, linkDriveBerkas);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/guru/berkas',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idGuru, linkDriveBerkas }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal mengunggah tautan berkas.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const idx = db.guru.findIndex((g) => g.id === idGuru);
  if (idx !== -1) {
    db.guru[idx].linkDriveBerkas = linkDriveBerkas.trim();
    db.guru[idx].statusBerkas = 'Belum Dicek';
    db.guru[idx].kelengkapanBerkas = 'Belum Ada';
    db.guru[idx].catatanKepsek = '';
    db.guru[idx].cekBerkas = {};
  }
  saveLocalDb(db);
  return toPayload(db);
}

export async function verifikasiKepsekClient(
  idGuru: string,
  kelengkapanBerkas: KelengkapanBerkas,
  statusBerkas: StatusBerkas,
  catatanKepsek: string,
  cekBerkas?: Record<string, StatusPoinBerkas>
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await verifikasiKepsekFs(idGuru, kelengkapanBerkas, statusBerkas, catatanKepsek, cekBerkas);
    return null;
  }
  if (isGasConfigured()) {
    return verifikasiKepsekGas(idGuru, kelengkapanBerkas, statusBerkas, catatanKepsek, cekBerkas);
  }
  if (isSupabaseConfigured()) {
    return verifikasiKepsekSb(idGuru, kelengkapanBerkas, statusBerkas, catatanKepsek, cekBerkas);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/kepsek/verifikasi',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idGuru, kelengkapanBerkas, statusBerkas, catatanKepsek, cekBerkas }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal memperbarui status berkas.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const idx = db.guru.findIndex((g) => g.id === idGuru);
  if (idx !== -1) {
    db.guru[idx].kelengkapanBerkas = kelengkapanBerkas;
    db.guru[idx].statusBerkas = statusBerkas;
    db.guru[idx].catatanKepsek = catatanKepsek.trim();
    if (cekBerkas) {
      db.guru[idx].cekBerkas = { ...cekBerkas };
    }
  }
  saveLocalDb(db);
  return toPayload(db);
}

export async function savePenilaianClient(params: {
  guru: GuruRecord;
  tahap: TahapSupervisi;
  items: Array<{
    idAspek: string;
    skor: 1 | 2 | 3 | 4 | 5 | null;
    teksRefleksi?: string;
    catatan: string;
  }>;
  masalah: string;
  pemecahan: string;
  rencanaTL: string;
  penilai: string;
  ownerUid: string;
  directoryUsers: UserAccount[];
}): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await savePenilaianFs(params);
    return null;
  }
  if (isGasConfigured()) {
    return savePenilaianGas(params);
  }
  if (isSupabaseConfigured()) {
    return savePenilaianSb(params);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/penilaian',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nipGuru: params.guru.nip,
        tahap: params.tahap,
        items: params.items,
        masalah: params.masalah,
        pemecahan: params.pemecahan,
        rencanaTL: params.rencanaTL,
        penilai: params.penilai,
      }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan penilaian.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const rawAspekList =
    params.tahap === 'Persiapan'
      ? db.aspekPersiapan
      : params.tahap === 'Pelaksanaan'
      ? db.aspekPelaksanaan
      : db.aspekEvaluasi;
  const aspekList = getAspekForGuru(rawAspekList, params.tahap, params.guru.mataPelajaran);
  db.penilaian = db.penilaian.filter(
    (p) => !(p.nipGuru === params.guru.nip && p.tahap === params.tahap)
  );
  params.items.forEach((item) => {
    const def = aspekList.find((a) => a.id === item.idAspek);
    const isText = def?.tipePenilaian === 'teks';
    db.penilaian.push({
      guruId: params.guru.id,
      nipGuru: params.guru.nip,
      idAspek: item.idAspek,
      tahap: params.tahap,
      skor: isText ? null : (Number(item.skor) as 1 | 2 | 3 | 4 | 5),
      teksRefleksi: isText ? item.teksRefleksi?.trim() || '' : undefined,
      catatan: item.catatan?.trim() || '',
      penilai: params.penilai,
    });
  });
  db.catatanTahap = db.catatanTahap.filter(
    (c) => !(c.nipGuru === params.guru.nip && c.tahap === params.tahap)
  );
  db.catatanTahap.push({
    guruId: params.guru.id,
    nipGuru: params.guru.nip,
    tahap: params.tahap,
    masalah: params.masalah.trim(),
    pemecahan: params.pemecahan.trim(),
    rencanaTL: params.rencanaTL.trim(),
    penilai: params.penilai,
    updatedAt: new Date().toISOString().slice(0, 10),
  });
  saveLocalDb(db);
  return toPayload(db);
}

export async function saveAspekClient(
  tahap: TahapSupervisi,
  input: Partial<AspekItem>,
  existingList: AspekItem[],
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await saveAspekFs(tahap, input, existingList, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return saveAspekGas(tahap, input);
  }
  if (isSupabaseConfigured()) {
    return saveAspekSb(tahap, input, existingList);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    `/api/aspek/${encodeURIComponent(tahap)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan aspek.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const key =
    tahap === 'Persiapan'
      ? 'aspekPersiapan'
      : tahap === 'Pelaksanaan'
      ? 'aspekPelaksanaan'
      : 'aspekEvaluasi';
  const prefix = tahap === 'Persiapan' ? 'P' : tahap === 'Pelaksanaan' ? 'L' : 'E';
  const resolvedType: TipePenilaianAspek =
    input.tipePenilaian === 'teks' || input.tipePenilaian === 'skor'
      ? input.tipePenilaian
      : tahap === 'Evaluasi'
      ? 'teks'
      : 'skor';
  const targetMapel: TargetMapelAspek =
    input.targetMapel === 'BK' || Boolean(input.id && input.id.startsWith('BK_')) ? 'BK' : 'Umum';
  if (input.id) {
    const idx = db[key].findIndex((a) => a.id === input.id);
    if (idx !== -1) {
      db[key][idx] = {
        id: input.id,
        kelompok: (input.kelompok || db[key][idx].kelompok).trim(),
        aspek: (input.aspek || '').trim(),
        kategoriDeskripsi: (input.kategoriDeskripsi || '').trim(),
        tipePenilaian: resolvedType,
        targetMapel,
      };
    }
  } else {
    const newId =
      targetMapel === 'BK'
        ? `BK_${prefix}${Date.now().toString().slice(-4)}`
        : `${prefix}${Date.now().toString().slice(-4)}`;
    db[key].push({
      id: newId,
      kelompok: (input.kelompok || 'UMUM').trim(),
      aspek: (input.aspek || '').trim(),
      kategoriDeskripsi: (input.kategoriDeskripsi || '').trim(),
      tipePenilaian: resolvedType,
      targetMapel,
    });
  }
  saveLocalDb(db);
  return toPayload(db);
}

export async function seedBkTemplateClient(
  existingAllIds: string[],
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await seedBkAspekFs(existingAllIds, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return seedBkAspekGas();
  }
  if (isSupabaseConfigured()) {
    return seedBkAspekSb();
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/aspek/seed-bk',
    { method: 'POST' }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal memuat template instrumen BK.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  upsertDefaultBkStage(db.aspekPersiapan, DEFAULT_BK_ASPEK_PERSIAPAN);
  upsertDefaultBkStage(db.aspekPelaksanaan, DEFAULT_BK_ASPEK_PELAKSANAAN);
  upsertDefaultBkStage(db.aspekEvaluasi, DEFAULT_BK_ASPEK_EVALUASI);
  saveLocalDb(db);
  return toPayload(db);
}

export async function deleteAspekClient(
  tahap: TahapSupervisi,
  id: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await deleteAspekFs(id);
    return null;
  }
  if (isGasConfigured()) {
    return deleteAspekGas(tahap, id);
  }
  if (isSupabaseConfigured()) {
    return deleteAspekSb(tahap, id);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    `/api/aspek/${encodeURIComponent(tahap)}/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menghapus aspek.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const key =
    tahap === 'Persiapan'
      ? 'aspekPersiapan'
      : tahap === 'Pelaksanaan'
      ? 'aspekPelaksanaan'
      : 'aspekEvaluasi';
  db[key] = db[key].filter((a) => a.id !== id);
  db.penilaian = db.penilaian.filter((p) => !(p.tahap === tahap && p.idAspek === id));
  saveLocalDb(db);
  return toPayload(db);
}

export async function savePoinBerkasClient(
  input: Partial<PoinBerkasItem>,
  existingList: PoinBerkasItem[],
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await savePoinBerkasFs(input, existingList, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return savePoinBerkasGas(input);
  }
  if (isSupabaseConfigured()) {
    return savePoinBerkasSb(input, existingList);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/poin-berkas',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan poin pemeriksaan berkas.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  if (!Array.isArray(db.poinBerkas)) {
    db.poinBerkas = DEFAULT_POIN_BERKAS.map((p) => ({ ...p }));
  }
  if (input.id) {
    const idx = db.poinBerkas.findIndex((p) => p.id === input.id);
    if (idx !== -1) {
      db.poinBerkas[idx] = {
        id: input.id,
        nama: (input.nama || '').trim(),
        deskripsi: (input.deskripsi || '').trim(),
        orderIndex: Number(input.orderIndex ?? db.poinBerkas[idx].orderIndex ?? idx + 1),
      };
    }
  } else {
    const maxNum = db.poinBerkas.reduce((max, p) => {
      const n = parseInt(p.id.replace(/\D/g, ''), 10);
      return Number.isNaN(n) ? max : Math.max(max, n);
    }, 0);
    const maxOrder = db.poinBerkas.reduce(
      (max, p) => Math.max(max, Number(p.orderIndex ?? 0)),
      db.poinBerkas.length
    );
    db.poinBerkas.push({
      id: `PB${maxNum + 1}`,
      nama: (input.nama || '').trim(),
      deskripsi: (input.deskripsi || '').trim(),
      orderIndex: Number(input.orderIndex ?? maxOrder + 1),
    });
  }
  db.poinBerkas.sort((a, b) => Number(a.orderIndex ?? 0) - Number(b.orderIndex ?? 0));
  saveLocalDb(db);
  return toPayload(db);
}

export async function deletePoinBerkasClient(
  id: string,
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await deletePoinBerkasFs(id, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return deletePoinBerkasGas(id);
  }
  if (isSupabaseConfigured()) {
    return deletePoinBerkasSb(id);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    `/api/poin-berkas/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menghapus poin pemeriksaan berkas.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  db.poinBerkas = (db.poinBerkas || []).filter((p) => p.id !== id);
  saveLocalDb(db);
  return toPayload(db);
}

export async function saveDirectoryUserClient(
  input: Partial<UserAccount> & { oldUsername?: string },
  existingUsers: UserAccount[],
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await saveDirectoryUserFs(input, existingUsers, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return saveDirectoryUserGas(input);
  }
  if (isSupabaseConfigured()) {
    return saveDirectoryUserSb(input);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/users',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan pengguna.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  if (input.oldUsername) {
    const idx = db.users.findIndex((u) => u.username === input.oldUsername);
    if (idx !== -1) {
      db.users[idx] = {
        ...db.users[idx],
        username: input.oldUsername === 'admin' ? 'admin' : (input.username || '').trim(),
        password: (input.password || '123').trim(),
        email: (input.email || '').trim(),
        nama: (input.nama || '').trim(),
        role: input.oldUsername === 'admin' ? 'Admin' : (input.role || 'Guru'),
        nip: (input.nip || '').trim(),
      };
    }
  } else {
    db.users.push({
      id: `U${Date.now()}`,
      username: (input.username || '').trim(),
      password: (input.password || '123').trim(),
      email: (input.email || '').trim(),
      nama: (input.nama || '').trim(),
      role: input.role || 'Guru',
      nip: (input.nip || '').trim(),
    });
  }
  saveLocalDb(db);
  return toPayload(db);
}

export async function deleteDirectoryUserClient(
  user: UserAccount
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await deleteDirectoryUserFs(user.id || user.username);
    return null;
  }
  if (isGasConfigured()) {
    return deleteDirectoryUserGas(user);
  }
  if (isSupabaseConfigured()) {
    return deleteDirectoryUserSb(user);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    `/api/users/${encodeURIComponent(user.username)}`,
    { method: 'DELETE' }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menghapus pengguna.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  db.users = db.users.filter((u) => u.username !== user.username);
  saveLocalDb(db);
  return toPayload(db);
}

export async function savePengaturanClient(
  input: PengaturanSekolah,
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  saveBrandingCache(input);
  if (auth.currentUser) {
    await savePengaturanFs(input, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return savePengaturanGas(input);
  }
  if (isSupabaseConfigured()) {
    return savePengaturanSb(input);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/pengaturan',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal memperbarui pengaturan.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  db.pengaturan = { ...db.pengaturan, ...input };
  saveLocalDb(db);
  return toPayload(db);
}

export async function saveAspekKepsekClient(
  input: Partial<AspekKepsekItem>,
  existingList: AspekKepsekItem[],
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await saveAspekKepsekFs(input, existingList, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return saveAspekKepsekGas(input);
  }
  if (isSupabaseConfigured()) {
    return saveAspekKepsekSb(input, existingList);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/kepsek-pkks/aspek',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan instrumen Kepala Sekolah.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  if (!Array.isArray(db.aspekKepsek)) {
    db.aspekKepsek = DEFAULT_ASPEK_KEPSEK.map((a) => ({ ...a }));
  }
  if (input.id) {
    const idx = db.aspekKepsek.findIndex((a) => a.id === input.id);
    if (idx !== -1) {
      db.aspekKepsek[idx] = {
        id: input.id,
        komponen: (input.komponen || db.aspekKepsek[idx].komponen || DEFAULT_PKKS_KOMPONEN).trim(),
        noUrut: Number(input.noUrut ?? db.aspekKepsek[idx].noUrut ?? 1),
        uraianTugas: (input.uraianTugas || '').trim(),
        kodeBukti: (input.kodeBukti || 'a').trim(),
        namaBukti: (input.namaBukti || '').trim(),
        orderIndex: Number(input.orderIndex ?? db.aspekKepsek[idx].orderIndex ?? idx + 1),
      };
    }
  } else {
    const maxOrder = db.aspekKepsek.reduce(
      (max, a) => Math.max(max, Number(a.orderIndex ?? 0)),
      db.aspekKepsek.length
    );
    db.aspekKepsek.push({
      id: `PKKS_${Date.now().toString().slice(-6)}`,
      komponen: (input.komponen || DEFAULT_PKKS_KOMPONEN).trim(),
      noUrut: Math.max(1, Number(input.noUrut ?? 1)),
      uraianTugas: (input.uraianTugas || '').trim(),
      kodeBukti: (input.kodeBukti || 'a').trim(),
      namaBukti: (input.namaBukti || '').trim(),
      orderIndex: Number(input.orderIndex ?? maxOrder + 1),
    });
  }
  db.aspekKepsek.sort((a, b) => {
    if (a.noUrut !== b.noUrut) return a.noUrut - b.noUrut;
    return Number(a.orderIndex ?? 0) - Number(b.orderIndex ?? 0);
  });
  saveLocalDb(db);
  return toPayload(db);
}

export async function deleteAspekKepsekClient(
  id: string,
  ownerUid: string
): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await deleteAspekKepsekFs(id, ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return deleteAspekKepsekGas(id);
  }
  if (isSupabaseConfigured()) {
    return deleteAspekKepsekSb(id);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    `/api/kepsek-pkks/aspek/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menghapus instrumen Kepala Sekolah.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  db.aspekKepsek = (db.aspekKepsek || []).filter((a) => a.id !== id);
  db.berkasKepsek = (db.berkasKepsek || []).filter((b) => b.idAspek !== id);
  db.penilaianKepsek = (db.penilaianKepsek || []).filter((p) => p.idAspek !== id);
  saveLocalDb(db);
  return toPayload(db);
}

export async function seedAspekKepsekClient(ownerUid: string): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await seedAspekKepsekFs(ownerUid);
    return null;
  }
  if (isGasConfigured()) {
    return seedAspekKepsekGas();
  }
  if (isSupabaseConfigured()) {
    return seedAspekKepsekSb();
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/kepsek-pkks/aspek/seed',
    { method: 'POST' }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal memuat template PKKS 3.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const list = Array.isArray(db.aspekKepsek) ? [...db.aspekKepsek] : [];
  const existingIds = new Set(list.map((a) => a.id));
  for (const def of DEFAULT_ASPEK_KEPSEK) {
    if (!existingIds.has(def.id)) {
      list.push({ ...def });
    }
  }
  db.aspekKepsek = list.sort((a, b) => Number(a.orderIndex ?? 0) - Number(b.orderIndex ?? 0));
  saveLocalDb(db);
  return toPayload(db);
}

export async function saveBerkasKepsekClient(params: {
  items: Array<Pick<BerkasKepsekItem, 'idAspek' | 'linkDrive' | 'catatanKepsek'>>;
  directoryUsers: UserAccount[];
  ownerUid: string;
  actorEmail: string;
}): Promise<AppDatabasePayload | null> {
  for (const it of params.items) {
    const clean = (it.linkDrive || '').trim();
    if (clean && !isValidHttpUrl(clean)) {
      throw new Error(`Tautan bukti (${it.idAspek}) harus diawali http:// atau https://.`);
    }
  }
  if (auth.currentUser) {
    await saveBerkasKepsekFs(
      params.items,
      params.directoryUsers,
      params.ownerUid,
      params.actorEmail
    );
    return null;
  }
  if (isGasConfigured()) {
    return saveBerkasKepsekGas(params.items);
  }
  if (isSupabaseConfigured()) {
    return saveBerkasKepsekSb(params.items);
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/kepsek-pkks/berkas',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: params.items }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan berkas PKKS.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const map = new Map<string, BerkasKepsekItem>();
  for (const existing of db.berkasKepsek || []) {
    map.set(existing.idAspek, existing);
  }
  const now = new Date().toISOString().slice(0, 10);
  for (const it of params.items) {
    map.set(it.idAspek, {
      id: it.idAspek,
      idAspek: it.idAspek,
      linkDrive: (it.linkDrive || '').trim(),
      catatanKepsek: (it.catatanKepsek || '').trim(),
      updatedAt: now,
    });
  }
  db.berkasKepsek = Array.from(map.values());
  saveLocalDb(db);
  return toPayload(db);
}

export async function savePenilaianKepsekClient(params: {
  penilai: string;
  tanggalPenilaian: string;
  items: Array<{ idAspek: string; skor: 0 | 1 | 2 | 3 | null; ket: string }>;
  directoryUsers: UserAccount[];
  ownerUid: string;
  actorEmail: string;
}): Promise<AppDatabasePayload | null> {
  if (auth.currentUser) {
    await savePenilaianKepsekFs(params);
    return null;
  }
  if (isGasConfigured()) {
    return savePenilaianKepsekGas({
      penilai: params.penilai,
      tanggalPenilaian: params.tanggalPenilaian,
      items: params.items,
    });
  }
  if (isSupabaseConfigured()) {
    return savePenilaianKepsekSb({
      penilai: params.penilai,
      tanggalPenilaian: params.tanggalPenilaian,
      items: params.items,
    });
  }
  const remote = await tryFetchJson<{ success: boolean; message?: string; data?: AppDatabasePayload }>(
    '/api/kepsek-pkks/penilaian',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        penilai: params.penilai,
        tanggalPenilaian: params.tanggalPenilaian,
        items: params.items,
      }),
    }
  );
  if (!remote.networkUnavailable && remote.json) {
    if (!remote.ok || !remote.json.success) {
      throw new Error(remote.json.message || 'Gagal menyimpan penilaian PKKS.');
    }
    return remote.json.data || null;
  }

  const db = loadLocalDb();
  const map = new Map<string, PenilaianKepsekItem>();
  for (const existing of db.penilaianKepsek || []) {
    map.set(existing.idAspek, existing);
  }
  const now = new Date().toISOString().slice(0, 10);
  const cleanPenilai = (params.penilai || 'Pengawas Sekolah').trim();
  const cleanTgl = (params.tanggalPenilaian || now).trim();
  for (const it of params.items) {
    map.set(it.idAspek, {
      id: it.idAspek,
      idAspek: it.idAspek,
      skor: it.skor,
      ket: (it.ket || '').trim(),
      penilai: cleanPenilai,
      tanggalPenilaian: cleanTgl,
      updatedAt: now,
    });
  }
  db.penilaianKepsek = Array.from(map.values());
  saveLocalDb(db);
  return toPayload(db);
}

