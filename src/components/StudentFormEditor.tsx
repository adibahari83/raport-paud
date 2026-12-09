import React, { useEffect, useState } from 'react';
import { Crop, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { type RaportStudentRecord } from '../types/raport';
import { resizeImagePreserveAspect, prepareDataUrlForAi } from '../utils/mediaAndPdf';
import { PhotoUploader } from './PhotoUploader';
import { ImageCropModal } from './ImageCropModal';

type SectionKey =
  | 'nilaiAgama'
  | 'jatiDiri'
  | 'literasiSains'
  | 'kokurikuler'
  | 'informasiPerkembangan';

interface StudentFormEditorProps {
  mode: 'identitas' | 'penilaian';
  student: RaportStudentRecord;
  onChange: (updated: RaportStudentRecord) => void;
  onPatchStudent?: (studentId: string, patch: Partial<RaportStudentRecord>) => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-700';

const LABEL_CLS = 'block text-xs font-medium text-slate-700 mb-1';

export const StudentFormEditor: React.FC<StudentFormEditorProps> = ({
  mode,
  student,
  onChange,
  onPatchStudent,
}) => {
  const [loadingSection, setLoadingSection] = useState<SectionKey | 'all' | null>(null);
  const [loadingNickname, setLoadingNickname] = useState(false);
  const [nicknameSuggestions, setNicknameSuggestions] = useState<string[]>([]);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccessMsg, setAiSuccessMsg] = useState<string | null>(null);
  const [sectionFeedback, setSectionFeedback] = useState<
    Partial<Record<SectionKey, { type: 'error' | 'success'; text: string }>>
  >({});
  const [pasFotoCropSrc, setPasFotoCropSrc] = useState<string | null>(null);

  useEffect(() => {
    setNicknameSuggestions([]);
    setNicknameError(null);
    setAiError(null);
    setAiSuccessMsg(null);
    setSectionFeedback({});
    setPasFotoCropSrc(null);
  }, [student.id]);

  const updateIdentity = (patch: Partial<RaportStudentRecord['identity']>) => {
    onChange({
      ...student,
      updatedAt: new Date().toISOString(),
      identity: { ...student.identity, ...patch },
    });
  };

  const updateHealth = (patch: Partial<RaportStudentRecord['healthMeta']>) => {
    onChange({
      ...student,
      updatedAt: new Date().toISOString(),
      healthMeta: { ...student.healthMeta, ...patch },
    });
  };

  const handlePassportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImagePreserveAspect(file, 1200, 0.92);
      setPasFotoCropSrc(dataUrl);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal memuat pas foto.');
    }
    e.target.value = '';
  };

  const parseJsonResponse = async (res: Response): Promise<Record<string, unknown>> => {
    const rawText = await res.text();
    try {
      return rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      if (res.status === 404) {
        throw new Error(
          'Endpoint backend AI (/api/ai) tidak ditemukan (404). Jika deploy di Vercel, pastikan kode terbaru beserta folder /api sudah ter-deploy dan GEMINI_API_KEY diisi di Environment Variables Vercel.',
        );
      }
      if (!res.ok) {
        const snippet = rawText
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 140);
        throw new Error(
          `Server mengembalikan status ${res.status}${snippet ? ` (${snippet})` : ''}. Pastikan GEMINI_API_KEY aktif di Environment Variables dan sudah Redeploy.`,
        );
      }
      throw new Error('Respons server AI tidak valid.');
    }
  };

  const applyPatch = (studentId: string, patch: Partial<RaportStudentRecord>) => {
    if (onPatchStudent) {
      onPatchStudent(studentId, patch);
    } else {
      onChange({ ...student, ...patch, updatedAt: new Date().toISOString() });
    }
  };

  const handleSuggestNickname = async () => {
    setNicknameError(null);
    setAiError(null);
    if (!student.identity.namaAnak.trim()) {
      setNicknameError('Isi Nama Lengkap Anak terlebih dahulu.');
      return;
    }
    setLoadingNickname(true);
    try {
      const res = await fetch('/api/ai/suggest-nickname', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: student.identity.namaAnak,
          gender: student.identity.jenisKelamin,
        }),
      });
      const payload = await parseJsonResponse(res);
      if (!res.ok) {
        throw new Error(
          typeof payload.error === 'string'
            ? payload.error
            : 'Gagal meminta saran nama panggilan AI.',
        );
      }
      const list = Array.isArray(payload.suggestions)
        ? payload.suggestions.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [];
      if (list.length > 0) {
        setNicknameSuggestions(list);
        updateIdentity({ namaPanggilan: list[0] });
      } else {
        setNicknameError('AI tidak memberikan saran nama panggilan. Silakan ketik manual.');
      }
    } catch (err) {
      setNicknameError(
        err instanceof Error ? err.message : 'Gagal menyarankan nama panggilan AI.',
      );
    } finally {
      setLoadingNickname(false);
    }
  };

  const callGeneratePatch = async (
    sectionType: SectionKey,
    currentRecord: RaportStudentRecord,
  ): Promise<Partial<RaportStudentRecord>> => {
    let briefNotes = '';
    let photos: string[] = [];

    if (sectionType === 'nilaiAgama') {
      briefNotes = currentRecord.nilaiAgamaNotes;
      photos = currentRecord.nilaiAgamaPhotos;
    } else if (sectionType === 'jatiDiri') {
      briefNotes = currentRecord.jatiDiriNotes;
      photos = currentRecord.jatiDiriPhotos;
    } else if (sectionType === 'literasiSains') {
      briefNotes = currentRecord.literasiSainsNotes;
      photos = currentRecord.literasiSainsPhotos;
    } else if (sectionType === 'kokurikuler') {
      briefNotes = currentRecord.kokurikulerNotes;
      photos = currentRecord.kokurikulerPhotos;
    } else {
      briefNotes = currentRecord.informasiPerkembanganNotes;
    }

    const prepared = await Promise.all(photos.slice(0, 3).map(prepareDataUrlForAi));
    const images = prepared.filter(
      (item): item is { mimeType: string; data: string } => item !== null,
    );

    const res = await fetch('/api/ai/generate-section', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sectionType,
        studentName: currentRecord.identity.namaAnak,
        nickname: currentRecord.identity.namaPanggilan,
        ageGroup: currentRecord.healthMeta.kelas,
        semester: currentRecord.healthMeta.semester,
        briefNotes,
        kokurikulerTitle: currentRecord.kokurikulerTitle,
        aspectTitles: currentRecord.nilaiAgamaAspects.map((a) => a.aspek),
        images,
        existingContext:
          sectionType === 'informasiPerkembangan'
            ? {
                nilaiAgamaSummary: currentRecord.nilaiAgamaAspects
                  .map((a) => `${a.aspek}: ${a.deskripsi}`)
                  .join(' '),
                jatiDiri: currentRecord.jatiDiriDescription,
                literasiSains: currentRecord.literasiSainsDescription,
                kokurikuler: currentRecord.kokurikulerDescription,
              }
            : undefined,
      }),
    });

    const payload = await parseJsonResponse(res);
    if (!res.ok) {
      throw new Error(
        typeof payload.error === 'string' ? payload.error : 'Gagal menghubungi layanan AI.',
      );
    }

    const descList = Array.isArray(payload.descriptions) ? payload.descriptions : null;
    if (sectionType === 'nilaiAgama' && descList) {
      return {
        nilaiAgamaAspects: currentRecord.nilaiAgamaAspects.map((item, idx) => ({
          ...item,
          deskripsi: String(descList[idx] ?? '').trim() || item.deskripsi,
        })),
      };
    }
    if (sectionType === 'jatiDiri' && typeof payload.text === 'string' && payload.text.trim()) {
      return { jatiDiriDescription: payload.text.trim() };
    }
    if (sectionType === 'literasiSains' && typeof payload.text === 'string' && payload.text.trim()) {
      return { literasiSainsDescription: payload.text.trim() };
    }
    if (sectionType === 'kokurikuler' && typeof payload.text === 'string' && payload.text.trim()) {
      return { kokurikulerDescription: payload.text.trim() };
    }
    if (
      sectionType === 'informasiPerkembangan' &&
      typeof payload.text === 'string' &&
      payload.text.trim()
    ) {
      return { informasiPerkembanganDescription: payload.text.trim() };
    }
    throw new Error('AI tidak mengembalikan isi deskripsi. Silakan coba lagi.');
  };

  const handleGenerateOne = async (sectionType: SectionKey) => {
    setAiError(null);
    setAiSuccessMsg(null);
    setSectionFeedback((prev) => ({ ...prev, [sectionType]: undefined }));
    setLoadingSection(sectionType);
    const snapshot = student;
    try {
      const patch = await callGeneratePatch(sectionType, snapshot);
      applyPatch(snapshot.id, patch);
      setSectionFeedback((prev) => ({
        ...prev,
        [sectionType]: {
          type: 'success',
          text: 'Deskripsi AI berhasil dibuat dan langsung tampil di pratinjau.',
        },
      }));
      setAiSuccessMsg('Deskripsi AI berhasil dibuat dan diterapkan ke pratinjau.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil AI.';
      setSectionFeedback((prev) => ({
        ...prev,
        [sectionType]: { type: 'error', text: msg },
      }));
      setAiError(msg);
    } finally {
      setLoadingSection(null);
    }
  };

  const handleGenerateAll = async () => {
    setAiError(null);
    setAiSuccessMsg(null);
    setSectionFeedback({});
    setLoadingSection('all');
    const snapshot = student;
    try {
      const targets: SectionKey[] = ['nilaiAgama', 'jatiDiri', 'literasiSains', 'kokurikuler'];
      const combinedPatch: Partial<RaportStudentRecord> = {};
      const nextFeedback: Partial<Record<SectionKey, { type: 'error' | 'success'; text: string }>> =
        {};
      let successCount = 0;
      let firstErrorMsg = '';
      let hitRateLimit = false;

      for (let i = 0; i < targets.length; i++) {
        const sec = targets[i];
        try {
          const patch = await callGeneratePatch(sec, snapshot);
          Object.assign(combinedPatch, patch);
          applyPatch(snapshot.id, patch);
          successCount++;
          nextFeedback[sec] = { type: 'success', text: 'Berhasil disusun AI.' };
          setSectionFeedback({ ...nextFeedback });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Gagal disusun AI.';
          if (!firstErrorMsg) firstErrorMsg = msg;
          nextFeedback[sec] = { type: 'error', text: msg };
          setSectionFeedback({ ...nextFeedback });
          if (msg.includes('429')) {
            hitRateLimit = true;
            break;
          }
        }
        if (i < targets.length - 1) {
          await new Promise((r) => setTimeout(r, 600));
        }
      }

      if (!hitRateLimit) {
        const mergedAfterCore: RaportStudentRecord = { ...snapshot, ...combinedPatch };
        try {
          const summaryPatch = await callGeneratePatch('informasiPerkembangan', mergedAfterCore);
          applyPatch(snapshot.id, summaryPatch);
          successCount++;
          nextFeedback.informasiPerkembangan = {
            type: 'success',
            text: 'Ringkasan berhasil disusun AI.',
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Gagal menyusun ringkasan AI.';
          if (!firstErrorMsg) firstErrorMsg = msg;
          nextFeedback.informasiPerkembangan = { type: 'error', text: msg };
        }
      }

      setSectionFeedback(nextFeedback);
      if (successCount === 5) {
        setAiSuccessMsg('Seluruh 5 bagian deskripsi raport berhasil dibuat otomatis oleh AI.');
      } else if (successCount > 0) {
        setAiError(`${successCount} dari 5 bagian berhasil dibuat. Sebagian gagal: ${firstErrorMsg}`);
      } else {
        setAiError(firstErrorMsg || 'Gagal menghubungi layanan AI.');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Sebagian proses AI gagal.');
    } finally {
      setLoadingSection(null);
    }
  };

  if (mode === 'identitas') {
    return (
      <div className="space-y-6">
        {/* Pas Foto */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">
            Pas Foto & Biodata Anak (Halaman 1)
          </h3>

          <div className="flex items-center gap-4">
            <div
              onClick={() => {
                if (student.identity.fotoSiswa) {
                  setPasFotoCropSrc(student.identity.fotoSiswa);
                }
              }}
              title={
                student.identity.fotoSiswa
                  ? 'Klik untuk crop, zoom, atau geser posisi pas foto'
                  : undefined
              }
              className={`w-16 h-20 border border-slate-300 rounded bg-slate-50 flex items-center justify-center overflow-hidden shrink-0 ${
                student.identity.fotoSiswa ? 'cursor-pointer hover:border-amber-600' : ''
              }`}
            >
              {student.identity.fotoSiswa ? (
                <img
                  src={student.identity.fotoSiswa}
                  alt="Pas foto siswa"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-[10px] text-slate-400 text-center px-1">3×4</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Unggah Pas Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePassportUpload}
                />
              </label>
              {student.identity.fotoSiswa && (
                <>
                  <button
                    type="button"
                    onClick={() => setPasFotoCropSrc(student.identity.fotoSiswa)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-md cursor-pointer"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>Crop / Atur Posisi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateIdentity({ fotoSiswa: '' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {pasFotoCropSrc && (
            <ImageCropModal
              imageSrc={pasFotoCropSrc}
              title="Sesuaikan & Crop Pas Foto (3×4)"
              defaultAspect="3:4"
              allowAspectSwitch={false}
              initialFitMode="cover"
              maxOutputChars={320_000}
              confirmLabel="Simpan Pas Foto"
              onCancel={() => setPasFotoCropSrc(null)}
              onConfirm={(croppedDataUrl) => {
                updateIdentity({ fotoSiswa: croppedDataUrl });
                setPasFotoCropSrc(null);
              }}
            />
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className={LABEL_CLS}>Nama Lengkap Anak</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.namaAnak}
                onChange={(e) => updateIdentity({ namaAnak: e.target.value })}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className={LABEL_CLS}>Nama Panggilan (Manual / Saran AI)</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ketik manual atau klik AI"
                  value={student.identity.namaPanggilan}
                  onChange={(e) => updateIdentity({ namaPanggilan: e.target.value })}
                />
                <button
                  type="button"
                  disabled={loadingNickname}
                  onClick={handleSuggestNickname}
                  title="Sarankan nama panggilan otomatis dari Nama Lengkap menggunakan AI"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {loadingNickname ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>AI</span>
                </button>
              </div>
              {nicknameSuggestions.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="text-[11px] text-slate-500">Pilih:</span>
                  {nicknameSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => updateIdentity({ namaPanggilan: s })}
                      className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                        student.identity.namaPanggilan === s
                          ? 'bg-amber-700 text-white border-amber-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {nicknameError && (
                <p className="mt-1 text-[11px] text-red-600">{nicknameError}</p>
              )}
            </div>
            <div>
              <label className={LABEL_CLS}>Jenis Kelamin</label>
              <select
                className={INPUT_CLS}
                value={student.identity.jenisKelamin}
                onChange={(e) => updateIdentity({ jenisKelamin: e.target.value })}
              >
                <option value="Perempuan">Perempuan</option>
                <option value="Laki-laki">Laki-laki</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>NIK</label>
              <input
                type="text"
                className={`${INPUT_CLS} font-mono-tabular`}
                value={student.identity.nik}
                onChange={(e) => updateIdentity({ nik: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>NISN / NIS</label>
              <input
                type="text"
                className={`${INPUT_CLS} font-mono-tabular`}
                value={student.identity.nisn}
                onChange={(e) => updateIdentity({ nisn: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <label className={LABEL_CLS}>Tempat, Tanggal Lahir</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.tempatTanggalLahir}
                onChange={(e) => updateIdentity({ tempatTanggalLahir: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Agama</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.agama}
                onChange={(e) => updateIdentity({ agama: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Anak ke</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.anakKe}
                onChange={(e) => updateIdentity({ anakKe: e.target.value })}
              />
            </div>
          </div>
        </section>

        {/* Orang Tua & Alamat */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">
            Orang Tua / Wali & Alamat
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Nama Ayah</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.namaAyah}
                onChange={(e) => updateIdentity({ namaAyah: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Nama Ibu</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.namaIbu}
                onChange={(e) => updateIdentity({ namaIbu: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Pekerjaan Ayah</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.pekerjaanAyah}
                onChange={(e) => updateIdentity({ pekerjaanAyah: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Pekerjaan Ibu</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.pekerjaanIbu}
                onChange={(e) => updateIdentity({ pekerjaanIbu: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <label className={LABEL_CLS}>Nomor HP Orang Tua</label>
              <input
                type="text"
                className={`${INPUT_CLS} font-mono-tabular`}
                value={student.identity.nomorHp}
                onChange={(e) => updateIdentity({ nomorHp: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <label className={LABEL_CLS}>Nama Jalan / Dusun / Desa</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.jalanDesa}
                onChange={(e) => updateIdentity({ jalanDesa: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Kecamatan</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.kecamatan}
                onChange={(e) => updateIdentity({ kecamatan: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Kabupaten / Kota</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.kabupatenKota}
                onChange={(e) => updateIdentity({ kabupatenKota: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Provinsi</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.identity.provinsi}
                onChange={(e) => updateIdentity({ provinsi: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Kode Pos</label>
              <input
                type="text"
                className={`${INPUT_CLS} font-mono-tabular`}
                value={student.identity.kodePos}
                onChange={(e) => updateIdentity({ kodePos: e.target.value })}
              />
            </div>
          </div>
        </section>

        {/* Data Kelas & Kesehatan */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">
            Data Kelas & Kesehatan (Halaman 2)
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Kelas / Kelompok</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.kelas}
                onChange={(e) => updateHealth({ kelas: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Fase</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.fase}
                onChange={(e) => updateHealth({ fase: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Tahun Ajaran</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.tahunAjaran}
                onChange={(e) => updateHealth({ tahunAjaran: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Semester</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.semester}
                onChange={(e) => updateHealth({ semester: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Tinggi Badan</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.tinggiBadan}
                onChange={(e) => updateHealth({ tinggiBadan: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Berat Badan</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.beratBadan}
                onChange={(e) => updateHealth({ beratBadan: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Mata</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.mata}
                onChange={(e) => updateHealth({ mata: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Hidung</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.hidung}
                onChange={(e) => updateHealth({ hidung: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Telinga</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.telinga}
                onChange={(e) => updateHealth({ telinga: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Gigi</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={student.healthMeta.gigi}
                onChange={(e) => updateHealth({ gigi: e.target.value })}
              />
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Batch AI Assistant Header */}
      <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/70 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Asisten Penilaian AI (Foto + Catatan Singkat)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Unggah foto kegiatan dan tulis poin singkat capaian siswa, lalu klik buat deskripsi
              untuk menyusun narasi Kurikulum Merdeka secara otomatis.
            </p>
          </div>
        </div>

        <div className="pt-1 border-t border-amber-200/80 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-800">
              Nama Panggilan di Raport & AI
            </label>
            <span className="text-[11px] text-slate-500">Manual sesuai ortu/anak atau Saran AI</span>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              className={INPUT_CLS}
              placeholder="Kosongkan agar AI memilih dari nama lengkap, atau ketik manual..."
              value={student.identity.namaPanggilan}
              onChange={(e) => updateIdentity({ namaPanggilan: e.target.value })}
            />
            <button
              type="button"
              disabled={loadingNickname}
              onClick={handleSuggestNickname}
              title="Sarankan nama panggilan otomatis dari Nama Lengkap menggunakan AI"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-white border border-amber-300 hover:bg-amber-100 rounded-md disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {loadingNickname ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Saran AI</span>
            </button>
          </div>
          {nicknameSuggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-slate-500">Opsi AI:</span>
              {nicknameSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => updateIdentity({ namaPanggilan: s })}
                  className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                    student.identity.namaPanggilan === s
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {nicknameError && <p className="text-[11px] text-red-600">{nicknameError}</p>}
        </div>
        <button
          type="button"
          disabled={loadingSection !== null}
          onClick={handleGenerateAll}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loadingSection === 'all' ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Menyusun semua deskripsi...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Buat Semua Deskripsi Sekaligus dengan AI</span>
            </>
          )}
        </button>

        {aiError && (
          <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md">
            {aiError}
          </div>
        )}
        {aiSuccessMsg && (
          <div className="p-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
            {aiSuccessMsg}
          </div>
        )}
      </div>

      {/* 1. Nilai Agama dan Budi Pekerti */}
      <section className="space-y-3 border-b border-slate-200 pb-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            1. Nilai Agama & Budi Pekerti (Hal. 2)
          </h3>
          <button
            type="button"
            disabled={loadingSection !== null}
            onClick={() => handleGenerateOne('nilaiAgama')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {loadingSection === 'nilaiAgama' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{loadingSection === 'nilaiAgama' ? 'Menyusun...' : 'Buat Deskripsi AI'}</span>
          </button>
        </div>
        {sectionFeedback.nilaiAgama && (
          <div
            className={`px-2.5 py-1.5 text-xs rounded-md border ${
              sectionFeedback.nilaiAgama.type === 'error'
                ? 'text-red-700 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {sectionFeedback.nilaiAgama.text}
          </div>
        )}

        <PhotoUploader
          label="Foto Kegiatan Nilai Agama (maks. 3)"
          photos={student.nilaiAgamaPhotos}
          onChange={(next) => onChange({ ...student, nilaiAgamaPhotos: next })}
        />

        <div>
          <label className={LABEL_CLS}>Catatan Singkat Guru (untuk bahan AI)</label>
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Misal: Tertib berdoa sebelum belajar, hafal surat Al-Ikhlas, sopan bersalaman dengan guru..."
            value={student.nilaiAgamaNotes}
            onChange={(e) => onChange({ ...student, nilaiAgamaNotes: e.target.value })}
          />
        </div>

        <div className="space-y-2.5 pt-1">
          {student.nilaiAgamaAspects.map((item, idx) => (
            <div key={item.id} className="space-y-1">
              <input
                type="text"
                className="w-full px-2.5 py-1 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded"
                value={item.aspek}
                onChange={(e) => {
                  const next = [...student.nilaiAgamaAspects];
                  next[idx] = { ...item, aspek: e.target.value };
                  onChange({ ...student, nilaiAgamaAspects: next });
                }}
              />
              <textarea
                rows={2}
                className={INPUT_CLS}
                value={item.deskripsi}
                onChange={(e) => {
                  const next = [...student.nilaiAgamaAspects];
                  next[idx] = { ...item, deskripsi: e.target.value };
                  onChange({ ...student, nilaiAgamaAspects: next });
                }}
              />
            </div>
          ))}
        </div>
      </section>

      {/* 2. Jati Diri */}
      <section className="space-y-3 border-b border-slate-200 pb-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">2. Jati Diri (Hal. 3)</h3>
          <button
            type="button"
            disabled={loadingSection !== null}
            onClick={() => handleGenerateOne('jatiDiri')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {loadingSection === 'jatiDiri' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{loadingSection === 'jatiDiri' ? 'Menyusun...' : 'Buat Deskripsi AI'}</span>
          </button>
        </div>
        {sectionFeedback.jatiDiri && (
          <div
            className={`px-2.5 py-1.5 text-xs rounded-md border ${
              sectionFeedback.jatiDiri.type === 'error'
                ? 'text-red-700 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {sectionFeedback.jatiDiri.text}
          </div>
        )}

        <PhotoUploader
          label="Foto Kegiatan Jati Diri (maks. 3)"
          photos={student.jatiDiriPhotos}
          onChange={(next) => onChange({ ...student, jatiDiriPhotos: next })}
        />

        <div>
          <label className={LABEL_CLS}>Catatan Singkat Guru</label>
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Misal: Mandiri memakai sepatu, berani tampil bercerita, mau antre dan berbagi mainan..."
            value={student.jatiDiriNotes}
            onChange={(e) => onChange({ ...student, jatiDiriNotes: e.target.value })}
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Narasi Jati Diri (hasil cetak)</label>
          <textarea
            rows={5}
            className={INPUT_CLS}
            value={student.jatiDiriDescription}
            onChange={(e) => onChange({ ...student, jatiDiriDescription: e.target.value })}
          />
        </div>
      </section>

      {/* 3. Literasi, Matematika, Sains, Rekayasa, Teknologi, dan Seni */}
      <section className="space-y-3 border-b border-slate-200 pb-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            3. Literasi & STEAM (Hal. 3)
          </h3>
          <button
            type="button"
            disabled={loadingSection !== null}
            onClick={() => handleGenerateOne('literasiSains')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {loadingSection === 'literasiSains' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{loadingSection === 'literasiSains' ? 'Menyusun...' : 'Buat Deskripsi AI'}</span>
          </button>
        </div>
        {sectionFeedback.literasiSains && (
          <div
            className={`px-2.5 py-1.5 text-xs rounded-md border ${
              sectionFeedback.literasiSains.type === 'error'
                ? 'text-red-700 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {sectionFeedback.literasiSains.text}
          </div>
        )}

        <PhotoUploader
          label="Foto Kegiatan Literasi, Matematika & Seni (maks. 3)"
          photos={student.literasiSainsPhotos}
          onChange={(next) => onChange({ ...student, literasiSainsPhotos: next })}
        />

        <div>
          <label className={LABEL_CLS}>Catatan Singkat Guru</label>
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Misal: Mengenali huruf vokal, menghitung balok 1-15, antusias eksperimen sains dan melukis..."
            value={student.literasiSainsNotes}
            onChange={(e) => onChange({ ...student, literasiSainsNotes: e.target.value })}
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Narasi Literasi, Matematika, Sains & Seni (hasil cetak)</label>
          <textarea
            rows={5}
            className={INPUT_CLS}
            value={student.literasiSainsDescription}
            onChange={(e) => onChange({ ...student, literasiSainsDescription: e.target.value })}
          />
        </div>
      </section>

      {/* 4. Kokurikuler */}
      <section className="space-y-3 border-b border-slate-200 pb-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">4. Kokurikuler (Hal. 4)</h3>
          <button
            type="button"
            disabled={loadingSection !== null}
            onClick={() => handleGenerateOne('kokurikuler')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {loadingSection === 'kokurikuler' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{loadingSection === 'kokurikuler' ? 'Menyusun...' : 'Buat Deskripsi AI'}</span>
          </button>
        </div>
        {sectionFeedback.kokurikuler && (
          <div
            className={`px-2.5 py-1.5 text-xs rounded-md border ${
              sectionFeedback.kokurikuler.type === 'error'
                ? 'text-red-700 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {sectionFeedback.kokurikuler.text}
          </div>
        )}

        <div>
          <label className={LABEL_CLS}>Judul Kegiatan / Projek Kokurikuler</label>
          <input
            type="text"
            className={INPUT_CLS}
            value={student.kokurikulerTitle}
            onChange={(e) => onChange({ ...student, kokurikulerTitle: e.target.value })}
          />
        </div>

        <PhotoUploader
          label="Foto Kegiatan Kokurikuler (maks. 3)"
          photos={student.kokurikulerPhotos}
          onChange={(next) => onChange({ ...student, kokurikulerPhotos: next })}
        />

        <div>
          <label className={LABEL_CLS}>Catatan Singkat Guru</label>
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Misal: Cooking class membuat kue sehat, mencuci tangan, mengaduk adonan bersama kelompok..."
            value={student.kokurikulerNotes}
            onChange={(e) => onChange({ ...student, kokurikulerNotes: e.target.value })}
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Narasi Kokurikuler (hasil cetak)</label>
          <textarea
            rows={4}
            className={INPUT_CLS}
            value={student.kokurikulerDescription}
            onChange={(e) => onChange({ ...student, kokurikulerDescription: e.target.value })}
          />
        </div>
      </section>

      {/* 5. Informasi Perkembangan Anak + Ketidakhadiran + Refleksi Opsional */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            5. Ringkasan Perkembangan & Kehadiran (Hal. 5)
          </h3>
          <button
            type="button"
            disabled={loadingSection !== null}
            onClick={() => handleGenerateOne('informasiPerkembangan')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            {loadingSection === 'informasiPerkembangan' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {loadingSection === 'informasiPerkembangan' ? 'Menyusun...' : 'Buat Ringkasan AI'}
            </span>
          </button>
        </div>
        {sectionFeedback.informasiPerkembangan && (
          <div
            className={`px-2.5 py-1.5 text-xs rounded-md border ${
              sectionFeedback.informasiPerkembangan.type === 'error'
                ? 'text-red-700 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            {sectionFeedback.informasiPerkembangan.text}
          </div>
        )}

        <div>
          <label className={LABEL_CLS}>Catatan Penekanan / Rekomendasi Guru</label>
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Misal: Aktif & percaya diri, perlu latihan mengelola emosi saat kecewa, siap ke jenjang berikutnya."
            value={student.informasiPerkembanganNotes}
            onChange={(e) =>
              onChange({ ...student, informasiPerkembanganNotes: e.target.value })
            }
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Informasi Mengenai Perkembangan Anak (hasil cetak)</label>
          <textarea
            rows={4}
            className={INPUT_CLS}
            value={student.informasiPerkembanganDescription}
            onChange={(e) =>
              onChange({ ...student, informasiPerkembanganDescription: e.target.value })
            }
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div>
            <label className={LABEL_CLS}>Sakit</label>
            <input
              type="text"
              className={`${INPUT_CLS} font-mono-tabular`}
              value={student.ketidakhadiran.sakit}
              onChange={(e) =>
                onChange({
                  ...student,
                  ketidakhadiran: { ...student.ketidakhadiran, sakit: e.target.value },
                })
              }
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Izin</label>
            <input
              type="text"
              className={`${INPUT_CLS} font-mono-tabular`}
              value={student.ketidakhadiran.izin}
              onChange={(e) =>
                onChange({
                  ...student,
                  ketidakhadiran: { ...student.ketidakhadiran, izin: e.target.value },
                })
              }
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Tanpa Keterangan</label>
            <input
              type="text"
              className={`${INPUT_CLS} font-mono-tabular`}
              value={student.ketidakhadiran.tanpaKeterangan}
              onChange={(e) =>
                onChange({
                  ...student,
                  ketidakhadiran: {
                    ...student.ketidakhadiran,
                    tanpaKeterangan: e.target.value,
                  },
                })
              }
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 space-y-2.5">
          <p className="text-xs font-medium text-slate-700">
            Refleksi Orang Tua/Wali (opsional — kosongkan jika diisi manual di kertas)
          </p>
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Isi jawaban poin 1 (opsional)..."
            value={student.refleksiOrtu.jawaban1}
            onChange={(e) =>
              onChange({
                ...student,
                refleksiOrtu: { ...student.refleksiOrtu, jawaban1: e.target.value },
              })
            }
          />
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Isi jawaban poin 2 (opsional)..."
            value={student.refleksiOrtu.jawaban2}
            onChange={(e) =>
              onChange({
                ...student,
                refleksiOrtu: { ...student.refleksiOrtu, jawaban2: e.target.value },
              })
            }
          />
          <textarea
            rows={2}
            className={INPUT_CLS}
            placeholder="Isi jawaban poin 3 (opsional)..."
            value={student.refleksiOrtu.jawaban3}
            onChange={(e) =>
              onChange({
                ...student,
                refleksiOrtu: { ...student.refleksiOrtu, jawaban3: e.target.value },
              })
            }
          />
        </div>
      </section>
    </div>
  );
};
