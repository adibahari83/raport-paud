import React from 'react';
import { Upload, X } from 'lucide-react';
import {
  PAPER_DIMENSIONS_MM,
  type FontPreset,
  type PageSettings,
  type SchoolProfile,
} from '../types/raport';
import { resizeImageToSlot } from '../utils/mediaAndPdf';
import { DefaultSchoolEmblem } from './RaportDecorations';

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
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToSlot(file, 420, 420, 'contain', 0.92);
      onSchoolChange({ ...school, logoDataUrl: dataUrl });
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
          <div className="w-16 h-16 rounded-full border border-slate-200 bg-white p-1 flex items-center justify-center overflow-hidden shrink-0">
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
              <button
                type="button"
                onClick={() => onSchoolChange({ ...school, logoDataUrl: '' })}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Pakai Logo Bawaan</span>
              </button>
            )}
          </div>
        </div>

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
            <div className="text-sm font-medium text-slate-900">Ornamen Gambar Sudut</div>
            <div className="text-xs text-slate-500">
              Motif ilustrasi warna di sudut halaman pada pratinjau & ekspor PDF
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
