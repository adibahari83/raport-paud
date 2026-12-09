import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_PAGE_SETTINGS,
  DEFAULT_SCHOOL_PROFILE,
  type AppWorkspaceState,
  type PageSettings,
  type RaportStudentRecord,
  type SchoolProfile,
} from '../types/raport';
import { compactDataUrlIfNeeded } from './mediaAndPdf';

const MEDIA_REF_PREFIX = '__media__:';
const MAX_MEDIA_DATA_URL_CHARS = 520_000;

function clampStr(val: unknown, maxLen: number): string {
  const s = typeof val === 'string' ? val : String(val ?? '');
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

export function sanitizeStudentId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `siswa-${Date.now()}`;
}

export function sanitizeSchool(raw: SchoolProfile): SchoolProfile {
  return {
    jenjang: clampStr(raw.jenjang, 150),
    namaSekolah: clampStr(raw.namaSekolah, 200),
    npsn: clampStr(raw.npsn, 64),
    alamat: clampStr(raw.alamat, 500),
    tempatTanggal: clampStr(raw.tempatTanggal, 150),
    namaKepalaSekolah: clampStr(raw.namaKepalaSekolah, 150),
    nipKepalaSekolah: clampStr(raw.nipKepalaSekolah, 80),
    namaGuruKelas: clampStr(raw.namaGuruKelas, 150),
    nipGuruKelas: clampStr(raw.nipGuruKelas, 80),
    logoDataUrl: clampStr(raw.logoDataUrl, 350000),
  };
}

export function sanitizePageSettings(raw: PageSettings): PageSettings {
  return {
    paperSize: 'F4',
    margins: {
      top: Number(raw.margins?.top ?? DEFAULT_PAGE_SETTINGS.margins.top),
      right: Number(raw.margins?.right ?? DEFAULT_PAGE_SETTINGS.margins.right),
      bottom: Number(raw.margins?.bottom ?? DEFAULT_PAGE_SETTINGS.margins.bottom),
      left: Number(raw.margins?.left ?? DEFAULT_PAGE_SETTINGS.margins.left),
    },
    showBorder: Boolean(raw.showBorder ?? true),
    showDecorations: Boolean(raw.showDecorations ?? false),
    fontPreset: raw.fontPreset === 'arial-narrow' ? 'arial-narrow' : 'template',
    fontSizeDeltaPt: Number(raw.fontSizeDeltaPt ?? DEFAULT_PAGE_SETTINGS.fontSizeDeltaPt ?? 0),
    lineHeightScale: Number(raw.lineHeightScale ?? DEFAULT_PAGE_SETTINGS.lineHeightScale ?? 1.42),
    sectionSpacingScale: Number(
      raw.sectionSpacingScale ?? DEFAULT_PAGE_SETTINGS.sectionSpacingScale ?? 1.0,
    ),
    photoHeightMm: Number(raw.photoHeightMm ?? DEFAULT_PAGE_SETTINGS.photoHeightMm ?? 35),
    photoFitMode: raw.photoFitMode === 'cover' ? 'cover' : 'contain',
  };
}

function makeMediaRef(mediaId: string): string {
  return `${MEDIA_REF_PREFIX}${mediaId}`;
}

function resolveMediaRef(val: unknown, mediaMap: Map<string, string>): string {
  if (typeof val !== 'string') return '';
  if (val.startsWith(MEDIA_REF_PREFIX)) {
    const id = val.slice(MEDIA_REF_PREFIX.length);
    return mediaMap.get(id) ?? '';
  }
  return val;
}

function resolveMediaList(arr: unknown, mediaMap: Map<string, string>): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => resolveMediaRef(item, mediaMap))
    .filter((item) => item.length > 0)
    .slice(0, 3);
}

function sanitizePhotoListForPayload(arr: unknown, prefix: string, slot: string): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is string => typeof item === 'string' && item.length > 0)
    .slice(0, 3)
    .map((item, idx) =>
      item.startsWith('data:image/') || item.startsWith(MEDIA_REF_PREFIX)
        ? makeMediaRef(`${prefix}__${slot}_${idx}`)
        : clampStr(item, 2000),
    );
}

export function buildSchoolCloudPayload(school: SchoolProfile): SchoolProfile {
  const base = sanitizeSchool({
    ...school,
    logoDataUrl:
      school.logoDataUrl &&
      (school.logoDataUrl.startsWith('data:image/') ||
        school.logoDataUrl.startsWith(MEDIA_REF_PREFIX))
        ? makeMediaRef('school__logo')
        : school.logoDataUrl || '',
  });
  return base;
}

export function buildStudentPayload(userId: string, student: RaportStudentRecord) {
  const safeId = sanitizeStudentId(student.id);
  const prefix = safeId.slice(0, 96);
  const rawFoto = student.identity.fotoSiswa || '';
  const cloudFoto =
    rawFoto && (rawFoto.startsWith('data:image/') || rawFoto.startsWith(MEDIA_REF_PREFIX))
      ? makeMediaRef(`${prefix}__pasfoto`)
      : clampStr(rawFoto, 2000);

  return {
    id: safeId,
    ownerId: userId,
    clientUpdatedAt: clampStr(student.updatedAt || new Date().toISOString(), 64),
    identity: {
      namaAnak: clampStr(student.identity.namaAnak, 200),
      namaPanggilan: clampStr(student.identity.namaPanggilan, 100),
      nik: clampStr(student.identity.nik, 64),
      nisn: clampStr(student.identity.nisn, 64),
      jenisKelamin: clampStr(student.identity.jenisKelamin, 40),
      tempatTanggalLahir: clampStr(student.identity.tempatTanggalLahir, 150),
      agama: clampStr(student.identity.agama, 50),
      anakKe: clampStr(student.identity.anakKe, 50),
      namaAyah: clampStr(student.identity.namaAyah, 150),
      namaIbu: clampStr(student.identity.namaIbu, 150),
      nomorHp: clampStr(student.identity.nomorHp, 64),
      pekerjaanAyah: clampStr(student.identity.pekerjaanAyah, 120),
      pekerjaanIbu: clampStr(student.identity.pekerjaanIbu, 120),
      jalanDesa: clampStr(student.identity.jalanDesa, 200),
      kecamatan: clampStr(student.identity.kecamatan, 100),
      kabupatenKota: clampStr(student.identity.kabupatenKota, 100),
      provinsi: clampStr(student.identity.provinsi, 100),
      kodePos: clampStr(student.identity.kodePos, 20),
      fotoSiswa: cloudFoto,
    },
    healthMeta: {
      kelas: clampStr(student.healthMeta.kelas, 100),
      fase: clampStr(student.healthMeta.fase, 80),
      tahunAjaran: clampStr(student.healthMeta.tahunAjaran, 40),
      semester: clampStr(student.healthMeta.semester, 40),
      tinggiBadan: clampStr(student.healthMeta.tinggiBadan, 80),
      beratBadan: clampStr(student.healthMeta.beratBadan, 80),
      mata: clampStr(student.healthMeta.mata, 80),
      hidung: clampStr(student.healthMeta.hidung, 80),
      telinga: clampStr(student.healthMeta.telinga, 80),
      gigi: clampStr(student.healthMeta.gigi, 80),
    },
    nilaiAgamaAspects: (student.nilaiAgamaAspects || []).slice(0, 10).map((a) => ({
      id: clampStr(a.id, 64),
      aspek: clampStr(a.aspek, 200),
      deskripsi: clampStr(a.deskripsi, 2000),
    })),
    nilaiAgamaNotes: clampStr(student.nilaiAgamaNotes, 4000),
    nilaiAgamaPhotos: sanitizePhotoListForPayload(student.nilaiAgamaPhotos, prefix, 'agama'),
    jatiDiriDescription: clampStr(student.jatiDiriDescription, 8000),
    jatiDiriNotes: clampStr(student.jatiDiriNotes, 4000),
    jatiDiriPhotos: sanitizePhotoListForPayload(student.jatiDiriPhotos, prefix, 'jati'),
    literasiSainsDescription: clampStr(student.literasiSainsDescription, 8000),
    literasiSainsNotes: clampStr(student.literasiSainsNotes, 4000),
    literasiSainsPhotos: sanitizePhotoListForPayload(
      student.literasiSainsPhotos,
      prefix,
      'literasi',
    ),
    kokurikulerTitle: clampStr(student.kokurikulerTitle, 300),
    kokurikulerDescription: clampStr(student.kokurikulerDescription, 8000),
    kokurikulerNotes: clampStr(student.kokurikulerNotes, 4000),
    kokurikulerPhotos: sanitizePhotoListForPayload(student.kokurikulerPhotos, prefix, 'kokur'),
    refleksiOrtu: {
      pertanyaan1: clampStr(student.refleksiOrtu.pertanyaan1, 500),
      jawaban1: clampStr(student.refleksiOrtu.jawaban1, 2000),
      pertanyaan2: clampStr(student.refleksiOrtu.pertanyaan2, 500),
      jawaban2: clampStr(student.refleksiOrtu.jawaban2, 2000),
      pertanyaan3: clampStr(student.refleksiOrtu.pertanyaan3, 500),
      jawaban3: clampStr(student.refleksiOrtu.jawaban3, 2000),
    },
    informasiPerkembanganDescription: clampStr(student.informasiPerkembanganDescription, 8000),
    informasiPerkembanganNotes: clampStr(student.informasiPerkembanganNotes, 4000),
    ketidakhadiran: {
      sakit: clampStr(student.ketidakhadiran.sakit, 40),
      izin: clampStr(student.ketidakhadiran.izin, 40),
      tanpaKeterangan: clampStr(student.ketidakhadiran.tanpaKeterangan, 40),
    },
  };
}

export interface MediaSyncTracker {
  syncedIds: Set<string>;
  lastValues: Map<string, string>;
}

async function upsertMediaDoc(
  userId: string,
  mediaId: string,
  studentId: string,
  rawDataUrl: string,
  tracker: MediaSyncTracker,
): Promise<void> {
  if (!rawDataUrl || !rawDataUrl.startsWith('data:image/')) return;
  if (tracker.syncedIds.has(mediaId) && tracker.lastValues.get(mediaId) === rawDataUrl) {
    return;
  }

  const compactUrl = await compactDataUrlIfNeeded(rawDataUrl, MAX_MEDIA_DATA_URL_CHARS, 1024);
  const safeDataUrl = clampStr(compactUrl, 750_000);
  if (!safeDataUrl.startsWith('data:image/')) return;

  const path = `workspaces/${userId}/media/${mediaId}`;
  const ref = doc(db, 'workspaces', userId, 'media', mediaId);
  const existsInCloud = tracker.syncedIds.has(mediaId);

  try {
    if (!existsInCloud) {
      await setDoc(ref, {
        id: mediaId,
        ownerId: userId,
        studentId: clampStr(studentId, 128),
        dataUrl: safeDataUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      try {
        await updateDoc(ref, {
          studentId: clampStr(studentId, 128),
          dataUrl: safeDataUrl,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('not-found') || msg.includes('No document to update')) {
          await setDoc(ref, {
            id: mediaId,
            ownerId: userId,
            studentId: clampStr(studentId, 128),
            dataUrl: safeDataUrl,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          throw err;
        }
      }
    }
    tracker.syncedIds.add(mediaId);
    tracker.lastValues.set(mediaId, rawDataUrl);
  } catch (err) {
    handleFirestoreError(err, existsInCloud ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

async function deleteMediaDocIfSynced(
  userId: string,
  mediaId: string,
  tracker: MediaSyncTracker,
): Promise<void> {
  if (!tracker.syncedIds.has(mediaId)) {
    tracker.lastValues.delete(mediaId);
    return;
  }
  const path = `workspaces/${userId}/media/${mediaId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', userId, 'media', mediaId));
    tracker.syncedIds.delete(mediaId);
    tracker.lastValues.delete(mediaId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncSchoolMedia(
  userId: string,
  school: SchoolProfile,
  tracker: MediaSyncTracker,
): Promise<void> {
  const logoId = 'school__logo';
  if (school.logoDataUrl && school.logoDataUrl.startsWith('data:image/')) {
    await upsertMediaDoc(userId, logoId, 'school', school.logoDataUrl, tracker);
  } else if (!school.logoDataUrl) {
    await deleteMediaDocIfSynced(userId, logoId, tracker);
  }
}

export async function syncStudentMedia(
  userId: string,
  student: RaportStudentRecord,
  tracker: MediaSyncTracker,
): Promise<void> {
  const safeId = sanitizeStudentId(student.id);
  const prefix = safeId.slice(0, 96);

  const pasFotoId = `${prefix}__pasfoto`;
  if (student.identity.fotoSiswa && student.identity.fotoSiswa.startsWith('data:image/')) {
    await upsertMediaDoc(userId, pasFotoId, safeId, student.identity.fotoSiswa, tracker);
  } else if (!student.identity.fotoSiswa) {
    await deleteMediaDocIfSynced(userId, pasFotoId, tracker);
  }

  const slotGroups: Array<{ slot: string; list: string[] }> = [
    { slot: 'agama', list: student.nilaiAgamaPhotos || [] },
    { slot: 'jati', list: student.jatiDiriPhotos || [] },
    { slot: 'literasi', list: student.literasiSainsPhotos || [] },
    { slot: 'kokur', list: student.kokurikulerPhotos || [] },
  ];

  for (const group of slotGroups) {
    for (let idx = 0; idx < 3; idx++) {
      const mediaId = `${prefix}__${group.slot}_${idx}`;
      const val = group.list[idx];
      if (val && val.startsWith('data:image/')) {
        await upsertMediaDoc(userId, mediaId, safeId, val, tracker);
      } else if (!val) {
        await deleteMediaDocIfSynced(userId, mediaId, tracker);
      }
    }
  }
}

export async function loadCloudWorkspace(userId: string): Promise<{
  exists: boolean;
  workspace: AppWorkspaceState | null;
  cloudStudentIds: Set<string>;
  syncedMediaIds: Set<string>;
  mediaValues: Map<string, string>;
}> {
  const workspacePath = `workspaces/${userId}`;
  let workspaceSnap;
  try {
    workspaceSnap = await getDoc(doc(db, 'workspaces', userId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, workspacePath);
  }

  if (!workspaceSnap.exists()) {
    return {
      exists: false,
      workspace: null,
      cloudStudentIds: new Set(),
      syncedMediaIds: new Set(),
      mediaValues: new Map(),
    };
  }

  const wData = workspaceSnap.data();
  const studentsPath = `workspaces/${userId}/students`;
  const mediaPath = `workspaces/${userId}/media`;

  let studentsSnap;
  try {
    const q = query(
      collection(db, 'workspaces', userId, 'students'),
      where('ownerId', '==', userId),
      limit(100),
    );
    studentsSnap = await getDocs(q);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, studentsPath);
  }

  const mediaMap = new Map<string, string>();
  const syncedMediaIds = new Set<string>();
  try {
    const mq = query(
      collection(db, 'workspaces', userId, 'media'),
      where('ownerId', '==', userId),
      limit(1000),
    );
    const mediaSnap = await getDocs(mq);
    mediaSnap.forEach((docSnap) => {
      const md = docSnap.data();
      syncedMediaIds.add(docSnap.id);
      if (typeof md.dataUrl === 'string' && md.dataUrl.length > 0) {
        mediaMap.set(docSnap.id, md.dataUrl);
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, mediaPath);
  }

  const students: RaportStudentRecord[] = [];
  const cloudStudentIds = new Set<string>();

  studentsSnap.forEach((docSnap) => {
    const d = docSnap.data();
    cloudStudentIds.add(docSnap.id);
    const rawIdentity = d.identity || {};
    students.push({
      id: docSnap.id,
      updatedAt:
        typeof d.clientUpdatedAt === 'string' ? d.clientUpdatedAt : new Date().toISOString(),
      identity: {
        ...rawIdentity,
        fotoSiswa: resolveMediaRef(rawIdentity.fotoSiswa, mediaMap),
      },
      healthMeta: d.healthMeta,
      nilaiAgamaAspects: Array.isArray(d.nilaiAgamaAspects) ? d.nilaiAgamaAspects : [],
      nilaiAgamaNotes: String(d.nilaiAgamaNotes || ''),
      nilaiAgamaPhotos: resolveMediaList(d.nilaiAgamaPhotos, mediaMap),
      jatiDiriDescription: String(d.jatiDiriDescription || ''),
      jatiDiriNotes: String(d.jatiDiriNotes || ''),
      jatiDiriPhotos: resolveMediaList(d.jatiDiriPhotos, mediaMap),
      literasiSainsDescription: String(d.literasiSainsDescription || ''),
      literasiSainsNotes: String(d.literasiSainsNotes || ''),
      literasiSainsPhotos: resolveMediaList(d.literasiSainsPhotos, mediaMap),
      kokurikulerTitle: String(d.kokurikulerTitle || ''),
      kokurikulerDescription: String(d.kokurikulerDescription || ''),
      kokurikulerNotes: String(d.kokurikulerNotes || ''),
      kokurikulerPhotos: resolveMediaList(d.kokurikulerPhotos, mediaMap),
      refleksiOrtu: d.refleksiOrtu,
      informasiPerkembanganDescription: String(d.informasiPerkembanganDescription || ''),
      informasiPerkembanganNotes: String(d.informasiPerkembanganNotes || ''),
      ketidakhadiran: d.ketidakhadiran,
    });
  });

  if (students.length === 0) {
    return {
      exists: true,
      workspace: null,
      cloudStudentIds,
      syncedMediaIds,
      mediaValues: mediaMap,
    };
  }

  const activeId =
    typeof wData.activeStudentId === 'string' &&
    students.some((s) => s.id === wData.activeStudentId)
      ? wData.activeStudentId
      : students[0].id;

  const rawSchool = { ...DEFAULT_SCHOOL_PROFILE, ...(wData.school || {}) };
  const resolvedSchool: SchoolProfile = {
    ...rawSchool,
    logoDataUrl: resolveMediaRef(rawSchool.logoDataUrl, mediaMap),
  };

  return {
    exists: true,
    cloudStudentIds,
    syncedMediaIds,
    mediaValues: mediaMap,
    workspace: {
      school: resolvedSchool,
      pageSettings: sanitizePageSettings({
        ...DEFAULT_PAGE_SETTINGS,
        ...(wData.pageSettings || {}),
      }),
      students,
      activeStudentId: activeId,
    },
  };
}

export async function saveCloudWorkspaceMeta(
  userId: string,
  school: SchoolProfile,
  pageSettings: PageSettings,
  activeStudentId: string,
  existsInCloud: boolean,
  mediaTracker: MediaSyncTracker,
): Promise<void> {
  const path = `workspaces/${userId}`;
  const ref = doc(db, 'workspaces', userId);
  const safeSchool = buildSchoolCloudPayload(school);
  const safeSettings = sanitizePageSettings(pageSettings);
  const safeActiveId = sanitizeStudentId(activeStudentId);

  try {
    if (!existsInCloud) {
      await setDoc(ref, {
        ownerId: userId,
        school: safeSchool,
        pageSettings: safeSettings,
        activeStudentId: safeActiveId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      try {
        await updateDoc(ref, {
          school: safeSchool,
          pageSettings: safeSettings,
          activeStudentId: safeActiveId,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('not-found') || msg.includes('No document to update')) {
          await setDoc(ref, {
            ownerId: userId,
            school: safeSchool,
            pageSettings: safeSettings,
            activeStudentId: safeActiveId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          throw err;
        }
      }
    }
  } catch (err) {
    handleFirestoreError(
      err,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }

  await syncSchoolMedia(userId, school, mediaTracker);
}

export async function saveCloudStudent(
  userId: string,
  student: RaportStudentRecord,
  existsInCloud: boolean,
  mediaTracker: MediaSyncTracker,
): Promise<void> {
  await syncStudentMedia(userId, student, mediaTracker);

  const payload = buildStudentPayload(userId, student);
  const path = `workspaces/${userId}/students/${payload.id}`;
  const ref = doc(db, 'workspaces', userId, 'students', payload.id);

  try {
    if (!existsInCloud) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const {
        id: _id,
        ownerId: _ownerId,
        ...mutableFields
      } = payload;
      try {
        await updateDoc(ref, {
          ...mutableFields,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('not-found') || msg.includes('No document to update')) {
          await setDoc(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          throw err;
        }
      }
    }
  } catch (err) {
    handleFirestoreError(
      err,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function deleteCloudStudent(
  userId: string,
  studentId: string,
  mediaTracker: MediaSyncTracker,
): Promise<void> {
  const safeId = sanitizeStudentId(studentId);
  const prefix = safeId.slice(0, 96);
  const path = `workspaces/${userId}/students/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', userId, 'students', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }

  const slotIds = [
    `${prefix}__pasfoto`,
    ...['agama', 'jati', 'literasi', 'kokur'].flatMap((slot) =>
      [0, 1, 2].map((idx) => `${prefix}__${slot}_${idx}`),
    ),
  ];
  for (const mediaId of slotIds) {
    await deleteMediaDocIfSynced(userId, mediaId, mediaTracker);
  }
}

export async function seedInitialCloudWorkspace(
  userId: string,
  state: AppWorkspaceState,
  mediaTracker: MediaSyncTracker,
): Promise<Set<string>> {
  const createdIds = new Set<string>();
  const path = `workspaces/${userId}`;

  try {
    // Must create parent workspace first so Master Gate exists() passes for subcollections
    await setDoc(doc(db, 'workspaces', userId), {
      ownerId: userId,
      school: buildSchoolCloudPayload(state.school),
      pageSettings: sanitizePageSettings(state.pageSettings),
      activeStudentId: sanitizeStudentId(state.activeStudentId),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  await syncSchoolMedia(userId, state.school, mediaTracker);

  for (const student of state.students) {
    await saveCloudStudent(userId, student, false, mediaTracker);
    createdIds.add(sanitizeStudentId(student.id));
  }

  return createdIds;
}
