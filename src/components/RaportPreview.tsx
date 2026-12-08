import React from 'react';
import {
  PAPER_DIMENSIONS_MM,
  type PageSettings,
  type RaportStudentRecord,
  type SchoolProfile,
} from '../types/raport';
import { DefaultSchoolEmblem, PageFrameDecorations } from './RaportDecorations';

interface RaportPreviewProps {
  school: SchoolProfile;
  pageSettings: PageSettings;
  student: RaportStudentRecord;
  zoom: number;
  pageRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
}

const PhotoSlotGrid: React.FC<{
  photos: string[];
  heightMm: number;
  fitMode: 'contain' | 'cover';
}> = ({ photos, heightMm, fitMode }) => {
  if (photos.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-3 gap-3.5">
      {photos.slice(0, 3).map((src, idx) => (
        <div
          key={idx}
          className="overflow-hidden bg-white flex items-center justify-center"
          style={{ height: `${heightMm}mm` }}
        >
          <img
            src={src}
            alt={`Dokumentasi kegiatan ${idx + 1}`}
            className={`w-full h-full ${fitMode === 'cover' ? 'object-cover' : 'object-contain'}`}
            referrerPolicy="no-referrer"
          />
        </div>
      ))}
    </div>
  );
};

export const RaportPreview: React.FC<RaportPreviewProps> = ({
  school,
  pageSettings,
  student,
  zoom,
  pageRefs,
}) => {
  const dims = PAPER_DIMENSIONS_MM.F4;
  const { margins, showBorder, showDecorations, fontPreset } = pageSettings;
  const fontDelta = pageSettings.fontSizeDeltaPt ?? 0;
  const lineHeight = pageSettings.lineHeightScale ?? 1.42;
  const spacingScale = pageSettings.sectionSpacingScale ?? 1.0;
  const photoHeightMm = pageSettings.photoHeightMm ?? 35;
  const photoFitMode = pageSettings.photoFitMode ?? 'contain';

  const isNarrow = fontPreset === 'arial-narrow';
  const bodyFontCls = isNarrow ? 'font-raport-arial-narrow' : 'font-raport-oregano';
  const headingFontCls = isNarrow ? 'font-raport-arial-narrow' : 'font-raport-gosmick';
  const boxTitleFontCls = isNarrow
    ? 'font-raport-arial-narrow font-bold'
    : 'font-raport-oregano';

  // CSS standard 96dpi mm to px conversion for outer scaled wrapper dimensions
  const MM_TO_PX = 96 / 25.4;
  const pageWidthPx = dims.width * MM_TO_PX;
  const pageHeightPx = dims.height * MM_TO_PX;

  // Exact content margins matching the template PDF (Atas 16, Kanan 25, Bawah 24, Kiri 34 mm)
  const contentStyle: React.CSSProperties = {
    paddingTop: `${margins.top}mm`,
    paddingRight: `${margins.right}mm`,
    paddingBottom: `${margins.bottom}mm`,
    paddingLeft: `${margins.left}mm`,
  };

  // Outer peach border sits cleanly outside the content margins (clamped >= 4mm from paper edge)
  const borderTopMm = Math.max(4, margins.top - 4);
  const borderRightMm = Math.max(4, margins.right - 10);
  const borderBottomMm = Math.max(4, margins.bottom - 5);
  const borderLeftMm = Math.max(4, margins.left - 10);

  const renderPageShell = (pageIndex: number, children: React.ReactNode) => (
    <div
      key={pageIndex}
      className="raport-page-wrapper relative mx-auto mb-8 last:mb-0 shadow-[0_8px_30px_rgba(15,23,42,0.12)] print:shadow-none print:mb-0"
      style={{
        width: `${pageWidthPx * zoom}px`,
        height: `${pageHeightPx * zoom}px`,
      }}
    >
      <div
        ref={(el) => {
          pageRefs.current[pageIndex] = el;
        }}
        className="raport-page-sheet relative bg-white text-[#1E1E1E] overflow-hidden select-text"
        style={{
          width: `${dims.width}mm`,
          height: `${dims.height}mm`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <PageFrameDecorations
          showBorder={showBorder}
          showDecorations={showDecorations}
          marginTopMm={borderTopMm}
          marginRightMm={borderRightMm}
          marginBottomMm={borderBottomMm}
          marginLeftMm={borderLeftMm}
        />
        <div className="relative z-10 w-full h-full flex flex-col" style={contentStyle}>
          {children}
        </div>
      </div>
    </div>
  );

  const identityRows: Array<{ num: string; label: string; value: string; isGroup?: boolean }> = [
    { num: '1.', label: 'Nama Anak', value: student.identity.namaAnak },
    { num: '', label: 'Nama Panggilan', value: student.identity.namaPanggilan },
    { num: '2.', label: 'NIK', value: student.identity.nik },
    { num: '3.', label: 'NISN/NIS', value: student.identity.nisn || '-' },
    { num: '4.', label: 'Jenis Kelamin', value: student.identity.jenisKelamin },
    { num: '5.', label: 'Tempat, Tanggal Lahir', value: student.identity.tempatTanggalLahir },
    { num: '6.', label: 'Agama', value: student.identity.agama },
    { num: '7.', label: 'Anak ke', value: student.identity.anakKe },
    { num: '8.', label: 'Orang Tua/Wali', value: '', isGroup: true },
    { num: '', label: 'Nama Ayah', value: student.identity.namaAyah },
    { num: '', label: 'Nama Ibu', value: student.identity.namaIbu },
    { num: '', label: 'Nomor HP', value: student.identity.nomorHp },
    { num: '9.', label: 'Pekerjaan Orang Tua/Wali', value: '', isGroup: true },
    { num: '', label: 'Ayah', value: student.identity.pekerjaanAyah },
    { num: '', label: 'Ibu', value: student.identity.pekerjaanIbu },
    { num: '10.', label: 'Alamat Orang Tua/Wali', value: '', isGroup: true },
    { num: '', label: 'Nama Jalan/Desa', value: student.identity.jalanDesa },
    { num: '', label: 'Kecamatan', value: student.identity.kecamatan },
    { num: '', label: 'Kabupaten/Kota', value: student.identity.kabupatenKota },
    { num: '', label: 'Provinsi', value: student.identity.provinsi },
    { num: '', label: 'Kode Pos', value: student.identity.kodePos },
  ];

  const renderParagraphs = (text: string) => {
    const blocks = text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (blocks.length === 0) {
      return (
        <p className="text-slate-400 italic">
          Deskripsi belum diisi. Gunakan editor atau tombol AI di panel kiri untuk menyusun narasi.
        </p>
      );
    }
    return blocks.map((para, i) => (
      <p
        key={i}
        className="whitespace-pre-line"
        style={i > 0 ? { marginTop: `${Math.round(8 * spacingScale)}px` } : undefined}
      >
        {para}
      </p>
    ));
  };

  return (
    <div className="print-container py-4">
      {/* HALAMAN 1: DATA DIRI ANAK */}
      {renderPageShell(
        0,
        <div className="flex flex-col px-2">
          <h1
            className={`text-center font-bold tracking-wide text-[#C25E1A] ${headingFontCls}`}
            style={{ fontSize: `${(15 + fontDelta * 0.4).toFixed(1)}pt`, marginBottom: '7mm' }}
          >
            DATA DIRI ANAK
          </h1>

          <div
            className={`${bodyFontCls} text-[#1E1E1E]`}
            style={{
              fontSize: `${((isNarrow ? 11.5 : 12.5) + fontDelta * 0.85).toFixed(1)}pt`,
              lineHeight: String(Math.max(1.3, Number((lineHeight + 0.08).toFixed(2)))),
              letterSpacing: '0.01em',
            }}
          >
            {identityRows.map((row, idx) => (
              <div
                key={idx}
                className="flex items-baseline"
                style={{ marginBottom: `${(1.2 * spacingScale).toFixed(2)}mm` }}
              >
                <div className="shrink-0" style={{ width: '8mm' }}>
                  {row.num}
                </div>
                <div className="shrink-0" style={{ width: '48mm' }}>
                  {row.label}
                </div>
                {!row.isGroup && (
                  <>
                    <div className="w-5 shrink-0 text-center">:</div>
                    <div className="flex-1 font-normal break-words">{row.value || '-'}</div>
                  </>
                )}
              </div>
            ))}
          </div>

          {/* Foto 3x4 & Tanda Tangan Kepala Sekolah */}
          <div
            className="flex items-start justify-end gap-10 pr-2"
            style={{ marginTop: `${(12 * spacingScale).toFixed(1)}mm` }}
          >
            <div
              className="border border-slate-700 bg-white flex items-center justify-center overflow-hidden shrink-0"
              style={{ width: '32mm', height: '42mm' }}
            >
              {student.identity.fotoSiswa ? (
                <img
                  src={student.identity.fotoSiswa}
                  alt={`Foto ${student.identity.namaAnak}`}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-[8.5pt] text-slate-300 font-raport-sans text-center px-2">
                  Pas Foto 3×4
                </span>
              )}
            </div>

            <div
              className={`${bodyFontCls} text-[#1E1E1E]`}
              style={{ width: '64mm', fontSize: isNarrow ? '11pt' : '12pt', lineHeight: '1.36' }}
            >
              <div>{school.tempatTanggal}</div>
              <div>Kepala Sekolah</div>
              <div className="uppercase">
                {school.jenjang.includes('TK') ? 'TK' : school.jenjang} {school.namaSekolah}
              </div>
              <div style={{ height: '18mm' }} />
              <div className={`${headingFontCls} font-bold underline uppercase text-[10.8pt]`}>
                {school.namaKepalaSekolah}
              </div>
              <div className={`${headingFontCls} text-[9.5pt]`}>
                {school.nipKepalaSekolah || '-'}
              </div>
            </div>
          </div>
        </div>,
      )}

      {/* HALAMAN 2: KOP SEKOLAH + IDENTITAS RINGKAS + NILAI AGAMA DAN BUDI PEKERTI */}
      {renderPageShell(
        1,
        <div className="flex flex-col">
          {/* Kop Surat */}
          <div className="flex items-center gap-3 pb-2 border-b-[2.5px] border-[#9C5C24]">
            <div className="shrink-0" style={{ width: '21mm', height: '21mm' }}>
              {school.logoDataUrl ? (
                <img
                  src={school.logoDataUrl}
                  alt="Logo Sekolah"
                  className="w-full h-full object-contain rounded-full"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <DefaultSchoolEmblem schoolName={school.namaSekolah} />
              )}
            </div>
            <div className="flex-1 text-center font-raport-serif text-[#111827] leading-tight">
              <div className="font-bold uppercase" style={{ fontSize: '13.5pt' }}>
                {school.jenjang}
              </div>
              <div className="font-bold uppercase" style={{ fontSize: '14.5pt' }}>
                {school.namaSekolah}
              </div>
              <div className="font-bold" style={{ fontSize: '11.5pt' }}>
                NPSN : {school.npsn}
              </div>
              <div className="font-raport-sans font-normal text-[#334155] mt-0.5" style={{ fontSize: '7.5pt' }}>
                {school.alamat}
              </div>
            </div>
          </div>

          <h2
            className={`text-center font-bold tracking-wide text-[#C25E1A] ${headingFontCls} uppercase`}
            style={{
              fontSize: '11.5pt',
              marginTop: '2.5mm',
              marginBottom: '2.5mm',
            }}
          >
            LAPORAN HASIL BELAJAR PESERTA DIDIK
          </h2>

          {/* Identitas & Kesehatan Grid */}
          <div
            className={`grid grid-cols-2 gap-x-5 gap-y-1 ${bodyFontCls}`}
            style={{ fontSize: isNarrow ? '10pt' : '10.8pt', lineHeight: '1.28' }}
          >
            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Nama</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.identity.namaAnak || '-'}
              </div>
            </div>
            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Kelas</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.kelas || '-'}
              </div>
            </div>

            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">NIK</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.identity.nik || '-'}
              </div>
            </div>
            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Fase</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.fase || '-'}
              </div>
            </div>

            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Tahun Ajaran</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.tahunAjaran || '-'}
              </div>
            </div>
            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Semester</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.semester || '-'}
              </div>
            </div>

            <div className="col-span-2 h-0.5" />

            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Tinggi Badan</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.tinggiBadan || '-'}
              </div>
            </div>
            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Berat Badan</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.beratBadan || '-'}
              </div>
            </div>

            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Mata</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.mata || '-'}
              </div>
            </div>
            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Hidung</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.hidung || '-'}
              </div>
            </div>

            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Telinga</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.telinga || '-'}
              </div>
            </div>
            <div className="flex items-center">
              <span className="w-24 shrink-0 text-[#B45309]">Gigi</span>
              <div className="flex-1 bg-[#E5ECD6] border border-[#D5A373] px-2 py-0.5 truncate">
                {student.healthMeta.gigi || '-'}
              </div>
            </div>
          </div>

          {/* Tabel Nilai Agama dan Budi Pekerti */}
          <div
            className="flex flex-col border border-[#BA9048] bg-[#FAF4E8]"
            style={{ marginTop: `${(3.5 * spacingScale).toFixed(1)}mm` }}
          >
            <div
              className={`bg-[#BA9048] text-white text-center ${boxTitleFontCls} py-1`}
              style={{
                fontSize: `${((isNarrow ? 12 : 13) + fontDelta * 0.45).toFixed(1)}pt`,
                letterSpacing: '0.015em',
              }}
            >
              Nilai Agama dan Budi Pekerti
            </div>

            <table className="w-full border-collapse">
              <thead>
                <tr className={`bg-[#F2DFB8] border-b border-[#D6BA82] text-[#1E1E1E] ${bodyFontCls}`}>
                  <th
                    className="text-center font-bold py-1 px-2 border-r border-[#D6BA82]"
                    style={{
                      width: '34%',
                      fontSize: `${((isNarrow ? 10.2 : 10.8) + fontDelta * 0.75).toFixed(1)}pt`,
                      letterSpacing: '0.01em',
                    }}
                  >
                    Aspek Pembiasaan
                  </th>
                  <th
                    className="text-center font-bold py-1 px-2"
                    style={{
                      fontSize: `${((isNarrow ? 10.2 : 10.8) + fontDelta * 0.75).toFixed(1)}pt`,
                      letterSpacing: '0.01em',
                    }}
                  >
                    Deskripsi Perkembangan Anak
                  </th>
                </tr>
              </thead>
              <tbody>
                {student.nilaiAgamaAspects.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={`${idx < student.nilaiAgamaAspects.length - 1 ? 'border-b border-[#E7D3AA] ' : ''}${idx % 2 === 1 ? 'bg-[#F6EBD4]/60' : 'bg-[#FCF8EE]'}`}
                  >
                    <td
                      className={`align-middle ${bodyFontCls} font-bold px-2.5 border-r border-[#E7D3AA]`}
                      style={{
                        fontSize: `${((isNarrow ? 10 : 10.6) + fontDelta * 0.85).toFixed(1)}pt`,
                        lineHeight: String(Number(lineHeight.toFixed(2))),
                        paddingTop: `${Math.round(4 * spacingScale)}px`,
                        paddingBottom: `${Math.round(4 * spacingScale)}px`,
                        letterSpacing: '0.01em',
                      }}
                    >
                      {item.aspek}
                    </td>
                    <td
                      className={`align-middle ${bodyFontCls} px-2.5 whitespace-pre-line`}
                      style={{
                        fontSize: `${((isNarrow ? 10 : 10.6) + fontDelta * 0.85).toFixed(1)}pt`,
                        lineHeight: String(Number(lineHeight.toFixed(2))),
                        paddingTop: `${Math.round(4 * spacingScale)}px`,
                        paddingBottom: `${Math.round(4 * spacingScale)}px`,
                        letterSpacing: '0.01em',
                      }}
                    >
                      {item.deskripsi || (
                        <span className="text-slate-400 italic">Belum diisi</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {student.nilaiAgamaPhotos.length > 0 && (
              <div className="px-3 py-2.5 bg-white border-t border-[#BA9048]">
                <PhotoSlotGrid
                  photos={student.nilaiAgamaPhotos}
                  heightMm={photoHeightMm}
                  fitMode={photoFitMode}
                />
              </div>
            )}
          </div>
        </div>,
      )}

      {/* HALAMAN 3: JATI DIRI + DASAR-DASAR LITERASI, MATEMATIKA, SAINS, REKAYASA, TEKNOLOGI, DAN SENI */}
      {renderPageShell(
        2,
        <div className="flex flex-col" style={{ gap: `${(3.8 * spacingScale).toFixed(1)}mm` }}>
          {/* Box 1: Jati Diri */}
          <div className="flex flex-col border border-[#5B3A70] bg-[#EDE6F2] overflow-hidden">
            <div
              className={`bg-[#5B3A70] text-white text-center ${boxTitleFontCls} py-1`}
              style={{
                fontSize: `${((isNarrow ? 12 : 13) + fontDelta * 0.45).toFixed(1)}pt`,
                letterSpacing: '0.015em',
              }}
            >
              Jati Diri
            </div>
            <div
              className={`px-3.5 ${bodyFontCls} text-[#1E1E1E]`}
              style={{
                fontSize: `${((isNarrow ? 10.4 : 11) + fontDelta).toFixed(1)}pt`,
                lineHeight: String(Number(lineHeight.toFixed(2))),
                paddingTop: `${Math.round(8 * spacingScale)}px`,
                paddingBottom: `${Math.round(8 * spacingScale)}px`,
                letterSpacing: '0.01em',
              }}
            >
              {renderParagraphs(student.jatiDiriDescription)}
            </div>
            {student.jatiDiriPhotos.length > 0 && (
              <div className="px-3 py-2.5 bg-white border-t border-[#5B3A70]">
                <PhotoSlotGrid
                  photos={student.jatiDiriPhotos}
                  heightMm={photoHeightMm}
                  fitMode={photoFitMode}
                />
              </div>
            )}
          </div>

          {/* Box 2: Literasi & STEAM */}
          <div className="flex flex-col border border-[#23748C] bg-[#DCEFF4] overflow-hidden">
            <div
              className={`bg-[#23748C] text-white text-center ${boxTitleFontCls} py-1 px-2`}
              style={{
                fontSize: `${((isNarrow ? 11.6 : 12.6) + fontDelta * 0.4).toFixed(1)}pt`,
                letterSpacing: '0.015em',
              }}
            >
              Dasar-Dasar Literasi, Matematika, Sains, Rekayasa, Teknologi, dan Seni
            </div>
            <div
              className={`px-3.5 ${bodyFontCls} text-[#1E1E1E]`}
              style={{
                fontSize: `${((isNarrow ? 10.4 : 11) + fontDelta).toFixed(1)}pt`,
                lineHeight: String(Number(lineHeight.toFixed(2))),
                paddingTop: `${Math.round(8 * spacingScale)}px`,
                paddingBottom: `${Math.round(8 * spacingScale)}px`,
                letterSpacing: '0.01em',
              }}
            >
              {renderParagraphs(student.literasiSainsDescription)}
            </div>
            {student.literasiSainsPhotos.length > 0 && (
              <div className="px-3 py-2.5 bg-white border-t border-[#23748C]">
                <PhotoSlotGrid
                  photos={student.literasiSainsPhotos}
                  heightMm={photoHeightMm}
                  fitMode={photoFitMode}
                />
              </div>
            )}
          </div>
        </div>,
      )}

      {/* HALAMAN 4: KOKURIKULER + REFLEKSI ORANG TUA/WALI */}
      {renderPageShell(
        3,
        <div className="flex flex-col" style={{ gap: `${(4.2 * spacingScale).toFixed(1)}mm` }}>
          {/* Kokurikuler */}
          <div className="flex flex-col border border-[#8E2430] bg-[#F6DEE0] overflow-hidden">
            <div
              className={`bg-[#8E2430] text-white text-center ${boxTitleFontCls} py-1 px-2`}
              style={{
                fontSize: `${((isNarrow ? 12 : 13) + fontDelta * 0.45).toFixed(1)}pt`,
                letterSpacing: '0.015em',
              }}
            >
              {student.kokurikulerTitle || 'Kokurikuler'}
            </div>
            <div
              className={`px-3.5 ${bodyFontCls} text-[#1E1E1E]`}
              style={{
                fontSize: `${((isNarrow ? 10.5 : 11.2) + fontDelta).toFixed(1)}pt`,
                lineHeight: String(Number(lineHeight.toFixed(2))),
                paddingTop: `${Math.round(8 * spacingScale)}px`,
                paddingBottom: `${Math.round(8 * spacingScale)}px`,
                letterSpacing: '0.01em',
              }}
            >
              {renderParagraphs(student.kokurikulerDescription)}
            </div>
            {student.kokurikulerPhotos.length > 0 && (
              <div className="px-3 py-2.5 bg-white border-t border-[#8E2430]">
                <PhotoSlotGrid
                  photos={student.kokurikulerPhotos}
                  heightMm={photoHeightMm}
                  fitMode={photoFitMode}
                />
              </div>
            )}
          </div>

          {/* Refleksi Orang Tua/Wali */}
          <div className="flex flex-col border border-[#E67E22] bg-[#FCE8D5] overflow-hidden">
            <div
              className={`bg-[#E67E22] text-white text-center ${boxTitleFontCls} py-1`}
              style={{
                fontSize: `${((isNarrow ? 12 : 13) + fontDelta * 0.45).toFixed(1)}pt`,
                letterSpacing: '0.015em',
              }}
            >
              Refleksi Orang Tua/Wali
            </div>
            <div
              className={`flex flex-col divide-y divide-[#F0BE90] ${bodyFontCls} text-[#1E1E1E]`}
              style={{
                fontSize: `${((isNarrow ? 10.4 : 11) + fontDelta * 0.85).toFixed(1)}pt`,
                lineHeight: String(Number(lineHeight.toFixed(2))),
                letterSpacing: '0.01em',
              }}
            >
              {[
                { num: '1.', q: student.refleksiOrtu.pertanyaan1, a: student.refleksiOrtu.jawaban1 },
                { num: '2.', q: student.refleksiOrtu.pertanyaan2, a: student.refleksiOrtu.jawaban2 },
                { num: '3.', q: student.refleksiOrtu.pertanyaan3, a: student.refleksiOrtu.jawaban3 },
              ].map((item, idx) => {
                const lines = item.q.split('\n');
                const blankSpaceMm = (idx === 2 ? 24 : 18) * Math.max(0.9, spacingScale);
                return (
                  <div
                    key={idx}
                    className="px-3.5 flex flex-col justify-start"
                    style={{
                      paddingTop: '2.5mm',
                      paddingBottom: item.a ? '3mm' : `${blankSpaceMm.toFixed(1)}mm`,
                      minHeight: `${Math.round((idx === 2 ? 44 : 35) * Math.max(0.9, spacingScale))}mm`,
                    }}
                  >
                    <div className="flex gap-2">
                      <span className={`shrink-0 ${headingFontCls} font-bold text-[10pt]`}>
                        {item.num}
                      </span>
                      <div>
                        <div>{lines[0]}</div>
                        {lines[1] && <div className="italic text-[#4A3728]">{lines[1]}</div>}
                      </div>
                    </div>
                    {item.a && (
                      <div className="mt-1.5 pl-5 text-[#1E293B] whitespace-pre-line">{item.a}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>,
      )}

      {/* HALAMAN 5: INFORMASI PERKEMBANGAN ANAK + KETIDAKHADIRAN + TANDA TANGAN */}
      {renderPageShell(
        4,
        <div className="flex flex-col">
          {/* Informasi Mengenai Perkembangan Anak */}
          <div className="border border-[#4F7932] bg-[#D6E8CE] overflow-hidden">
            <div
              className={`bg-[#4F7932] text-white text-center ${boxTitleFontCls} py-1`}
              style={{
                fontSize: `${((isNarrow ? 12 : 13) + fontDelta * 0.45).toFixed(1)}pt`,
                letterSpacing: '0.015em',
              }}
            >
              Informasi Mengenai Perkembangan Anak
            </div>
            <div
              className={`px-3.5 ${bodyFontCls} text-[#1E1E1E]`}
              style={{
                fontSize: `${((isNarrow ? 10.6 : 11.3) + fontDelta).toFixed(1)}pt`,
                lineHeight: String(Number(lineHeight.toFixed(2))),
                paddingTop: `${Math.round(10 * spacingScale)}px`,
                paddingBottom: `${Math.round(10 * spacingScale)}px`,
                letterSpacing: '0.01em',
              }}
            >
              {renderParagraphs(student.informasiPerkembanganDescription)}
            </div>
          </div>

          {/* Ketidakhadiran */}
          <div
            className="border border-[#8D877E] bg-white overflow-hidden"
            style={{ marginTop: `${(8 * spacingScale).toFixed(1)}mm` }}
          >
            <div
              className={`bg-[#8D877E] text-white text-center ${boxTitleFontCls} py-1`}
              style={{
                fontSize: `${((isNarrow ? 11.8 : 12.5) + fontDelta * 0.4).toFixed(1)}pt`,
                letterSpacing: '0.015em',
              }}
            >
              Ketidakhadiran
            </div>
            <table className="w-full border-collapse text-[#1E1E1E]">
              <thead>
                <tr className={`border-b border-[#B8B2A9] bg-[#F5F3F0] ${headingFontCls}`}>
                  <th className="w-1/3 text-left px-3 py-1.5 font-bold text-[10pt]">Sakit</th>
                  <th className="w-1/3 text-left px-3 py-1.5 font-bold text-[10pt]">Izin</th>
                  <th className="w-1/3 text-left px-3 py-1.5 font-bold text-[10pt]">
                    Tanpa Keterangan
                  </th>
                </tr>
              </thead>
              <tbody className={bodyFontCls}>
                <tr>
                  <td
                    className="px-3 py-1.5"
                    style={{ fontSize: `${(10.8 + fontDelta * 0.6).toFixed(1)}pt` }}
                  >
                    {student.ketidakhadiran.sakit || '0 Hari'}
                  </td>
                  <td
                    className="px-3 py-1.5"
                    style={{ fontSize: `${(10.8 + fontDelta * 0.6).toFixed(1)}pt` }}
                  >
                    {student.ketidakhadiran.izin || '0 Hari'}
                  </td>
                  <td
                    className="px-3 py-1.5"
                    style={{ fontSize: `${(10.8 + fontDelta * 0.6).toFixed(1)}pt` }}
                  >
                    {student.ketidakhadiran.tanpaKeterangan || '0 Hari'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Blok Tanda Tangan */}
          <div
            className={`px-2 ${bodyFontCls} text-[#1E1E1E]`}
            style={{
              marginTop: `${(12 * spacingScale).toFixed(1)}mm`,
              fontSize: `${((isNarrow ? 11 : 12) + fontDelta * 0.6).toFixed(1)}pt`,
              lineHeight: String(Math.max(1.3, Number((lineHeight - 0.02).toFixed(2)))),
            }}
          >
            <div className="flex justify-between items-start">
              <div className="w-[44%]">
                <div className="invisible">.</div>
                <div>Orang Tua/Wali</div>
                <div style={{ height: '19mm' }} />
                <div className={`${headingFontCls} font-bold underline uppercase text-[10.5pt]`}>
                  {student.identity.namaAyah ||
                    student.identity.namaIbu ||
                    '.........................'}
                </div>
              </div>

              <div className="w-[42%]">
                <div>{school.tempatTanggal}</div>
                <div>Guru Kelas,</div>
                <div style={{ height: '19mm' }} />
                <div className={`${headingFontCls} font-bold underline uppercase text-[10.5pt]`}>
                  {school.namaGuruKelas}
                </div>
                <div className={`${headingFontCls} text-[9.5pt]`}>{school.nipGuruKelas || '-'}</div>
              </div>
            </div>

            <div className="mt-5 text-center">
              <div>Mengetahui,</div>
              <div className="uppercase">
                Kepala {school.jenjang.includes('TK') ? 'TK' : school.jenjang} {school.namaSekolah}
              </div>
              <div style={{ height: '19mm' }} />
              <div className={`${headingFontCls} font-bold underline uppercase text-[10.5pt]`}>
                {school.namaKepalaSekolah}
              </div>
              <div className={`${headingFontCls} text-[9.5pt]`}>
                {school.nipKepalaSekolah || '-'}
              </div>
            </div>
          </div>
        </div>,
      )}
    </div>
  );
};
