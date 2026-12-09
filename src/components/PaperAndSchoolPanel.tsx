import React, { useState } from 'react';
import { Crop, Upload, X } from 'lucide-react';
import {
  DEFAULT_PAGE_SETTINGS,
  PAPER_DIMENSIONS_MM,
  type FontPreset,
  type PageSettings,
  type PhotoFitMode,
  type SchoolProfile,
} from '../types/raport';
import { resizeImagePreserveAspect } from '../utils/mediaAndPdf';
import { DefaultSchoolEmblem } from './RaportDecorations';
import { ImageCropModal } from './ImageCropModal';

interface PaperAndSchoolPanelProps {
  mode: 'sekolah' | 'kertas';
  school: SchoolProfile;
  pageSettings: PageSettings;
  onSchoolChange: (next: SchoolProfile) => void;
  onPageSettingsChange: (next: PageSettings) => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-700';

const LABEL_CLS = 'block text-xs font-medium text-slate-700 mb-1';

export const PaperAndSchoolPanel: React.FC<PaperAndSchoolPanelProps> = ({
  mode,
  school,
  pageSettings,
  onSchoolChange,
  onPageSettingsChange,
}) => {
  const [logoCropSrc, setLogoCropSrc] = useState<string | null>(null);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImagePreserveAspect(file, 1000, 0.92);
      setLogoCropSrc(dataUrl);
    } catch {
      // Ignore invalid image silently
    }
    e.target.value = '';
  };

  if (mode === 'sekolah') {
    return (
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">
          Profil Sekolah & Penandatangan
        </h3>

        <div className="flex items-center gap-4">
          <div
            onClick={() => {
              if (school.logoDataUrl) setLogoCropSrc(school.logoDataUrl);
            }}
            title={school.logoDataUrl ? 'Klik untuk crop / sesuaikan posisi logo' : undefined}
            className={`w-16 h-16 rounded-full border border-slate-200 bg-white p-1 flex items-center justify-center overflow-hidden shrink-0 ${
              school.logoDataUrl ? 'cursor-pointer hover:border-amber-600' : ''
            }`}
          >
            {school.logoDataUrl ? (
              <img
                src={school.logoDataUrl}
                alt="Logo sekolah"
                className="w-full h-full object-contain rounded-full"
                referrerPolicy="no-referrer"
              />
            ) : (
              <DefaultSchoolEmblem schoolName={school.namaSekolah} />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Ganti Logo Sekolah</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </label>
            {school.logoDataUrl && (
              <>
                <button
                  type="button"
                  onClick={() => setLogoCropSrc(school.logoDataUrl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-md cursor-pointer"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Crop / Atur Posisi</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSchoolChange({ ...school, logoDataUrl: '' })}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Pakai Logo Bawaan</span>
                </button>
              </>
            )}
          </div>
        </div>

        {logoCropSrc && (
          <ImageCropModal
            imageSrc={logoCropSrc}
            title="Sesuaikan & Crop Logo Sekolah"
            defaultAspect="1:1"
            allowAspectSwitch={true}
            initialFitMode="contain"
            circleGuide={true}
            maxOutputChars={320_000}
            confirmLabel="Simpan Logo"
            secondaryActionLabel="Pakai Tanpa Crop"
            onSecondaryAction={() => {
              onSchoolChange({ ...school, logoDataUrl: logoCropSrc });
              setLogoCropSrc(null);
            }}
            onCancel={() => setLogoCropSrc(null)}
            onConfirm={(croppedDataUrl) => {
              onSchoolChange({ ...school, logoDataUrl: croppedDataUrl });
              setLogoCropSrc(null);
            }}
          />
        )}

        <div className="space-y-3">
          <div>
            <label className={LABEL_CLS}>Jenjang Lembaga</label>
            <input
              type="text"
              className={INPUT_CLS}
              value={school.jenjang}
              onChange={(e) => onSchoolChange({ ...school, jenjang: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Nama Sekolah</label>
            <input
              type="text"
              className={INPUT_CLS}
              value={school.namaSekolah}
              onChange={(e) => onSchoolChange({ ...school, namaSekolah: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>NPSN</label>
            <input
              type="text"
              className={`${INPUT_CLS} font-mono-tabular`}
              value={school.npsn}
              onChange={(e) => onSchoolChange({ ...school, npsn: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Alamat Lengkap Sekolah</label>
            <textarea
              rows={2}
              className={INPUT_CLS}
              value={school.alamat}
              onChange={(e) => onSchoolChange({ ...school, alamat: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Tempat & Tanggal Raport</label>
            <input
              type="text"
              className={INPUT_CLS}
              value={school.tempatTanggal}
              onChange={(e) => onSchoolChange({ ...school, tempatTanggal: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <div>
              <label className={LABEL_CLS}>Nama Kepala Sekolah</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={school.namaKepalaSekolah}
                onChange={(e) =>
                  onSchoolChange({ ...school, namaKepalaSekolah: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLS}>NIP / NUPTK Kepala</label>
              <input
                type="text"
                className={`${INPUT_CLS} font-mono-tabular`}
                value={school.nipKepalaSekolah}
                onChange={(e) =>
                  onSchoolChange({ ...school, nipKepalaSekolah: e.target.value })
                }
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Nama Guru Kelas</label>
              <input
                type="text"
                className={INPUT_CLS}
                value={school.namaGuruKelas}
                onChange={(e) => onSchoolChange({ ...school, namaGuruKelas: e.target.value })}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>NIP / NUPTK Guru</label>
              <input
                type="text"
                className={`${INPUT_CLS} font-mono-tabular`}
                value={school.nipGuruKelas}
                onChange={(e) => onSchoolChange({ ...school, nipGuruKelas: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const updateMargin = (key: keyof PageSettings['margins'], raw: string) => {
    const num = Math.max(4, Math.min(45, Number(raw) || 0));
    onPageSettingsChange({
      ...pageSettings,
      margins: {
        ...pageSettings.margins,
        [key]: num,
      },
    });
  };

  const applyTemplatePreset = () => {
    onPageSettingsChange({
      ...pageSettings,
      margins: { top: 16, right: 25, bottom: 24, left: 34 },
    });
  };

  const applyEqualPreset = (val: number) => {
    onPageSettingsChange({
      ...pageSettings,
      margins: { top: val, right: val, bottom: val, left: val },
    });
  };

  const dims = PAPER_DIMENSIONS_MM.F4;

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">
          Ukuran Kertas & Tipografi Tetap
        </h3>

        <div className="p-3 rounded-md border border-amber-700 bg-amber-50/70">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">F4 / Folio (8.5 × 13 in)</span>
            <span className="text-xs font-mono-tabular text-amber-900">
              {dims.width} × {dims.height} mm
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Ukuran kertas sesuai persis dengan file PDF contoh (612 × 936 pt), agar tata letak,
            tabel, kotak foto, dan jarak antar halaman tetap rapi di PDF maupun DOCX.
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-700">Pilihan Font Raport</div>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                {
                  id: 'template' as FontPreset,
                  title: 'Template Asli',
                  desc: 'Oregano & GosmickSans',
                },
                {
                  id: 'arial-narrow' as FontPreset,
                  title: 'Arial Narrow',
                  desc: 'Rapi, ramping & resmi',
                },
              ] as const
            ).map((opt) => {
              const active = (pageSettings.fontPreset || 'template') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onPageSettingsChange({ ...pageSettings, fontPreset: opt.id })}
                  className={`p-2.5 text-left rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-700 bg-amber-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="space-y-4 border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <h3 className="text-sm font-semibold text-slate-900">Ukuran Font &amp; Spasi Tulisan</h3>
          <button
            type="button"
            onClick={() =>
              onPageSettingsChange({
                ...pageSettings,
                fontSizeDeltaPt: DEFAULT_PAGE_SETTINGS.fontSizeDeltaPt,
                lineHeightScale: DEFAULT_PAGE_SETTINGS.lineHeightScale,
                sectionSpacingScale: DEFAULT_PAGE_SETTINGS.sectionSpacingScale,
                photoHeightMm: DEFAULT_PAGE_SETTINGS.photoHeightMm,
                photoFitMode: DEFAULT_PAGE_SETTINGS.photoFitMode,
              })
            }
            className="px-2 py-1 text-[11px] font-medium border border-slate-200 rounded bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Reset Standar
          </button>
        </div>

        {/* Ukuran Font Isi */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Ukuran Font Deskripsi &amp; Isi</span>
            <span className="font-mono-tabular font-semibold text-amber-800">
              {(() => {
                const d = pageSettings.fontSizeDeltaPt ?? 0;
                const base = (pageSettings.fontPreset || 'template') === 'arial-narrow' ? 10.5 : 11;
                return `${d >= 0 ? `+${d}` : d} pt (~${(base + d).toFixed(1)} pt)`;
              })()}
            </span>
          </div>
          <input
            type="range"
            min={-1.5}
            max={4}
            step={0.5}
            value={pageSettings.fontSizeDeltaPt ?? 0}
            onChange={(e) =>
              onPageSettingsChange({ ...pageSettings, fontSizeDeltaPt: Number(e.target.value) })
            }
            className="w-full accent-amber-700 cursor-pointer"
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { label: 'Standar', val: 0 },
              { label: '+1 pt', val: 1 },
              { label: '+2 pt', val: 2 },
              { label: '+3 pt', val: 3 },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                onClick={() => onPageSettingsChange({ ...pageSettings, fontSizeDeltaPt: p.val })}
                className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                  (pageSettings.fontSizeDeltaPt ?? 0) === p.val
                    ? 'border-amber-700 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Spasi Baris Tulisan */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Spasi Antar Baris Tulisan</span>
            <span className="font-mono-tabular font-semibold text-amber-800">
              {(pageSettings.lineHeightScale ?? 1.42).toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            min={1.2}
            max={1.9}
            step={0.05}
            value={pageSettings.lineHeightScale ?? 1.42}
            onChange={(e) =>
              onPageSettingsChange({ ...pageSettings, lineHeightScale: Number(e.target.value) })
            }
            className="w-full accent-amber-700 cursor-pointer"
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { label: 'Rapat (1.30)', val: 1.3 },
              { label: 'Standar (1.42)', val: 1.42 },
              { label: 'Lega (1.60)', val: 1.6 },
              { label: 'Lebar (1.80)', val: 1.8 },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                onClick={() => onPageSettingsChange({ ...pageSettings, lineHeightScale: p.val })}
                className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                  Math.abs((pageSettings.lineHeightScale ?? 1.42) - p.val) < 0.03
                    ? 'border-amber-700 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Jarak Antar Kotak & Paragraf */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Jarak Antar Kotak &amp; Paragraf</span>
            <span className="font-mono-tabular font-semibold text-amber-800">
              {(pageSettings.sectionSpacingScale ?? 1.0).toFixed(1)}×
            </span>
          </div>
          <input
            type="range"
            min={0.8}
            max={2.0}
            step={0.1}
            value={pageSettings.sectionSpacingScale ?? 1.0}
            onChange={(e) =>
              onPageSettingsChange({
                ...pageSettings,
                sectionSpacingScale: Number(e.target.value),
              })
            }
            className="w-full accent-amber-700 cursor-pointer"
          />
          <p className="text-[11px] text-slate-500">
            Atur agar halaman penuh merata dan tidak menyisakan ruang kosong terlalu lebar di bawah.
          </p>
        </div>

        {/* Lampiran Foto Kegiatan */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <div className="text-xs font-medium text-slate-700">Tampilan Lampiran Foto Kegiatan</div>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                {
                  id: 'contain' as PhotoFitMode,
                  title: 'Utuh (Tanpa Terpotong)',
                  desc: 'Semua bagian foto terlihat penuh',
                },
                {
                  id: 'cover' as PhotoFitMode,
                  title: 'Penuhi Bingkai',
                  desc: 'Foto dipotong agar penuh kotak',
                },
              ] as const
            ).map((opt) => {
              const active = (pageSettings.photoFitMode ?? 'contain') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onPageSettingsChange({ ...pageSettings, photoFitMode: opt.id })}
                  className={`p-2 text-left rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-700 bg-amber-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Tinggi Kotak Lampiran Foto</span>
              <span className="font-mono-tabular font-semibold text-amber-800">
                {pageSettings.photoHeightMm ?? 35} mm
              </span>
            </div>
            <input
              type="range"
              min={26}
              max={50}
              step={1}
              value={pageSettings.photoHeightMm ?? 35}
              onChange={(e) =>
                onPageSettingsChange({ ...pageSettings, photoHeightMm: Number(e.target.value) })
              }
              className="w-full accent-amber-700 cursor-pointer"
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <h3 className="text-sm font-semibold text-slate-900">Pengaturan Margin (mm)</h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={applyTemplatePreset}
              className="px-2 py-1 text-[11px] font-medium border border-amber-300 text-amber-900 rounded bg-amber-50 hover:bg-amber-100 cursor-pointer"
            >
              Sesuai Template
            </button>
            <button
              type="button"
              onClick={() => applyEqualPreset(10)}
              className="px-2 py-1 text-[11px] font-medium border border-slate-200 rounded bg-white hover:bg-slate-50 cursor-pointer"
            >
              10mm
            </button>
            <button
              type="button"
              onClick={() => applyEqualPreset(15)}
              className="px-2 py-1 text-[11px] font-medium border border-slate-200 rounded bg-white hover:bg-slate-50 cursor-pointer"
            >
              15mm
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Margin Atas (mm)</label>
            <input
              type="number"
              min={4}
              max={45}
              className={`${INPUT_CLS} font-mono-tabular`}
              value={pageSettings.margins.top}
              onChange={(e) => updateMargin('top', e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Margin Bawah (mm)</label>
            <input
              type="number"
              min={4}
              max={45}
              className={`${INPUT_CLS} font-mono-tabular`}
              value={pageSettings.margins.bottom}
              onChange={(e) => updateMargin('bottom', e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Margin Kiri (mm)</label>
            <input
              type="number"
              min={4}
              max={45}
              className={`${INPUT_CLS} font-mono-tabular`}
              value={pageSettings.margins.left}
              onChange={(e) => updateMargin('left', e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Margin Kanan (mm)</label>
            <input
              type="number"
              min={4}
              max={45}
              className={`${INPUT_CLS} font-mono-tabular`}
              value={pageSettings.margins.right}
              onChange={(e) => updateMargin('right', e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="space-y-3 border-t border-slate-200 pt-4">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-900">Garis Tepi Halaman</div>
            <div className="text-xs text-slate-500">
              Tampilkan atau sembunyikan bingkai persegi di tepi kertas (PDF & DOCX)
            </div>
          </div>
          <input
            type="checkbox"
            checked={pageSettings.showBorder}
            onChange={(e) =>
              onPageSettingsChange({ ...pageSettings, showBorder: e.target.checked })
            }
            className="w-4 h-4 accent-amber-700 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-900">Ornamen Gambar Latar</div>
            <div className="text-xs text-slate-500">
              Gambar ornamen di lapisan belakang agar tidak menutupi tabel maupun tulisan
            </div>
          </div>
          <input
            type="checkbox"
            checked={pageSettings.showDecorations}
            onChange={(e) =>
              onPageSettingsChange({ ...pageSettings, showDecorations: e.target.checked })
            }
            className="w-4 h-4 accent-amber-700 cursor-pointer"
          />
        </label>
      </section>

      <section className="p-3.5 rounded-md border border-slate-200 bg-slate-50 space-y-2 text-xs text-slate-600">
        <div className="font-semibold text-slate-800">Penyesuaian Otomatis Gambar & DOCX</div>
        <p>
          Setiap foto yang diunggah (baik ukuran kecil maupun besar) otomatis diubah ukurannya agar
          pas pada slot masing-masing. File <strong>DOCX</strong> menyimpan pengaturan kertas F4,
          margin, garis tepi, serta pilihan font Anda.
        </p>
      </section>
    </div>
  );
};
