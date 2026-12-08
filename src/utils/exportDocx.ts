import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  LineRuleType,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  PAPER_DIMENSIONS_MM,
  type PageSettings,
  type RaportStudentRecord,
  type SchoolProfile,
} from '../types/raport';

const FONT_OREGANO = 'Oregano';
const FONT_GOSMICK = 'GosmickSans';
const FONT_ARIAL_NARROW = 'Arial Narrow';
const FONT_SERIF = 'Times New Roman';
const FONT_SANS = 'Calibri';

// 1 mm = 56.6929133858 twips
const mmToTwips = (mm: number) => Math.round(mm * 56.6929133858);

interface LoadedImage {
  bytes: Uint8Array;
  type: 'jpg' | 'png';
  width: number;
  height: number;
}

function loadImageFromDataUrl(
  dataUrl: string,
  targetBoxW: number,
  targetBoxH: number,
  contain = false,
): Promise<LoadedImage | null> {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      resolve(null);
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const scale = 2;
        canvas.width = Math.round(targetBoxW * scale);
        canvas.height = Math.round(targetBoxH * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const srcRatio = img.width / img.height;
        const dstRatio = canvas.width / canvas.height;
        let drawW = canvas.width;
        let drawH = canvas.height;
        let drawX = 0;
        let drawY = 0;

        if (contain) {
          if (srcRatio > dstRatio) {
            drawH = canvas.width / srcRatio;
            drawY = (canvas.height - drawH) / 2;
          } else {
            drawW = canvas.height * srcRatio;
            drawX = (canvas.width - drawW) / 2;
          }
        } else {
          if (srcRatio > dstRatio) {
            drawW = canvas.height * srcRatio;
            drawX = (canvas.width - drawW) / 2;
          } else {
            drawH = canvas.width / srcRatio;
            drawY = (canvas.height - drawH) / 2;
          }
        }

        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        const outDataUrl = canvas.toDataURL('image/jpeg', 0.92);
        const base64 = outDataUrl.split(',')[1] || '';
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        resolve({
          bytes,
          type: 'jpg',
          width: targetBoxW,
          height: targetBoxH,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function renderDefaultEmblemDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 240, 240);

  ctx.beginPath();
  ctx.arc(120, 120, 112, 0, Math.PI * 2);
  ctx.fillStyle = '#15803D';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(120, 120, 74, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.fillStyle = '#15803D';
  ctx.fillRect(82, 134, 76, 16);
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(120, 134);
  ctx.lineTo(120, 84);
  ctx.stroke();

  ctx.fillStyle = '#84CC16';
  ctx.beginPath();
  ctx.ellipse(104, 96, 18, 10, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.ellipse(136, 88, 18, 10, 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(120, 56, 8, 0, Math.PI * 2);
  ctx.fill();

  return canvas.toDataURL('image/png');
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};

function makeCellBorder(color: string, size = 6) {
  const b = { style: BorderStyle.SINGLE, size, color };
  return { top: b, bottom: b, left: b, right: b };
}

function makeParagraphLines(
  text: string,
  bodyFont: string,
  fontSizeHalfPt: number,
  lineTwips = 295,
  afterTwips = 70,
): Paragraph[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (blocks.length === 0) {
    return [
      new Paragraph({
        spacing: { line: lineTwips, lineRule: LineRuleType.AUTO, before: 0, after: 0 },
        children: [
          new TextRun({
            text: 'Deskripsi belum diisi.',
            font: bodyFont,
            size: fontSizeHalfPt,
            color: '94A3B8',
            italics: true,
          }),
        ],
      }),
    ];
  }

  return blocks.map(
    (block, idx) =>
      new Paragraph({
        spacing: {
          line: lineTwips,
          lineRule: LineRuleType.AUTO,
          before: idx === 0 ? 10 : 50,
          after: idx === blocks.length - 1 ? 10 : afterTwips,
        },
        children: [
          new TextRun({
            text: block,
            font: bodyFont,
            size: fontSizeHalfPt,
            color: '1E1E1E',
          }),
        ],
      }),
  );
}

async function buildPhotoStripTable(
  photos: string[],
  contentWidthTwips: number,
): Promise<Table | null> {
  if (photos.length === 0) return null;

  const colW = Math.floor((contentWidthTwips - 160) / 3);
  const imgBoxW = 186;
  const imgBoxH = 104;

  const loaded = await Promise.all(
    photos.slice(0, 3).map((src) => loadImageFromDataUrl(src, imgBoxW, imgBoxH, false)),
  );

  const cells: TableCell[] = [];
  for (let i = 0; i < 3; i++) {
    const item = loaded[i];
    cells.push(
      new TableCell({
        width: { size: colW, type: WidthType.DXA },
        borders: NO_BORDERS,
        margins: { top: 30, bottom: 30, left: 45, right: 45 },
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: item
              ? [
                  new ImageRun({
                    data: item.bytes,
                    type: item.type,
                    transformation: { width: item.width, height: item.height },
                  }),
                ]
              : [],
          }),
        ],
      }),
    );
  }

  return new Table({
    width: { size: contentWidthTwips - 100, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [new TableRow({ children: cells })],
  });
}

export async function exportRaportToDocx(
  school: SchoolProfile,
  pageSettings: PageSettings,
  student: RaportStudentRecord,
  fileName: string,
): Promise<void> {
  const dims = PAPER_DIMENSIONS_MM.F4;
  const { margins, showBorder, fontPreset } = pageSettings;

  const isNarrow = fontPreset === 'arial-narrow';
  const bodyFont = isNarrow ? FONT_ARIAL_NARROW : FONT_OREGANO;
  const headingFont = isNarrow ? FONT_ARIAL_NARROW : FONT_GOSMICK;

  // Exact content margins in twips matching the template PDF
  const marginTopTwips = mmToTwips(margins.top);
  const marginRightTwips = mmToTwips(margins.right);
  const marginBottomTwips = mmToTwips(margins.bottom);
  const marginLeftTwips = mmToTwips(margins.left);
  const contentWidthTwips =
    mmToTwips(dims.width) - marginLeftTwips - marginRightTwips;

  const logoSource = school.logoDataUrl || renderDefaultEmblemDataUrl();
  const [logoImg, passportImg] = await Promise.all([
    loadImageFromDataUrl(logoSource, 76, 76, true),
    loadImageFromDataUrl(student.identity.fotoSiswa, 115, 150, false),
  ]);

  const [agamaPhotosTable, jatiDiriPhotosTable, literasiPhotosTable, kokuPhotosTable] =
    await Promise.all([
      buildPhotoStripTable(student.nilaiAgamaPhotos, contentWidthTwips),
      buildPhotoStripTable(student.jatiDiriPhotos, contentWidthTwips),
      buildPhotoStripTable(student.literasiSainsPhotos, contentWidthTwips),
      buildPhotoStripTable(student.kokurikulerPhotos, contentWidthTwips),
    ]);

  // ---------------- PAGE 1: DATA DIRI ANAK ----------------
  const identityRowsData: Array<{ num: string; label: string; value: string; isGroup?: boolean }> = [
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

  const colNumW = mmToTwips(8);
  const colLabelW = mmToTwips(48);
  const colColonW = mmToTwips(6);
  const colValueW = contentWidthTwips - colNumW - colLabelW - colColonW;

  const identityTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: identityRowsData.map((row) => {
      return new TableRow({
        children: [
          new TableCell({
            width: { size: colNumW, type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 35, bottom: 35, left: 0, right: 20 },
            children: [
              new Paragraph({
                spacing: { line: 300, lineRule: LineRuleType.AUTO, before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: row.num,
                    font: bodyFont,
                    size: isNarrow ? 23 : 25,
                    color: '1E1E1E',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: colLabelW, type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 35, bottom: 35, left: 0, right: 40 },
            children: [
              new Paragraph({
                spacing: { line: 300, lineRule: LineRuleType.AUTO, before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: row.label,
                    font: bodyFont,
                    size: isNarrow ? 23 : 25,
                    color: '1E1E1E',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: colColonW, type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 35, bottom: 35, left: 20, right: 20 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { line: 300, lineRule: LineRuleType.AUTO, before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: row.isGroup ? '' : ':',
                    font: bodyFont,
                    size: isNarrow ? 23 : 25,
                    color: '1E1E1E',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: colValueW, type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 35, bottom: 35, left: 40, right: 40 },
            children: [
              new Paragraph({
                spacing: { line: 300, lineRule: LineRuleType.AUTO, before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: row.isGroup ? '' : row.value || '-',
                    font: bodyFont,
                    size: isNarrow ? 23 : 25,
                    color: '1E1E1E',
                  }),
                ],
              }),
            ],
          }),
        ],
      });
    }),
  });

  const p1LeftSpacerW = Math.floor(contentWidthTwips * 0.25);
  const p1PhotoBoxW = mmToTwips(34);
  const p1MidSpacerW = mmToTwips(10);
  const p1SignW = contentWidthTwips - p1LeftSpacerW - p1PhotoBoxW - p1MidSpacerW;

  const page1FooterTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: p1LeftSpacerW, type: WidthType.DXA },
            borders: NO_BORDERS,
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: p1PhotoBoxW, type: WidthType.DXA },
            borders: makeCellBorder('334155', 8),
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 40, bottom: 40, left: 40, right: 40 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: passportImg ? 0 : 750, after: passportImg ? 0 : 750 },
                children: passportImg
                  ? [
                      new ImageRun({
                        data: passportImg.bytes,
                        type: passportImg.type,
                        transformation: { width: passportImg.width, height: passportImg.height },
                      }),
                    ]
                  : [
                      new TextRun({
                        text: 'Pas Foto 3×4',
                        font: FONT_SANS,
                        size: 16,
                        color: 'CBD5E1',
                      }),
                    ],
              }),
            ],
          }),
          new TableCell({
            width: { size: p1MidSpacerW, type: WidthType.DXA },
            borders: NO_BORDERS,
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: p1SignW, type: WidthType.DXA },
            borders: NO_BORDERS,
            children: [
              new Paragraph({
                spacing: { line: 280, before: 0, after: 0 },
                children: [
                  new TextRun({ text: school.tempatTanggal, font: bodyFont, size: isNarrow ? 22 : 24 }),
                ],
              }),
              new Paragraph({
                spacing: { line: 280, before: 0, after: 0 },
                children: [
                  new TextRun({ text: 'Kepala Sekolah', font: bodyFont, size: isNarrow ? 22 : 24 }),
                ],
              }),
              new Paragraph({
                spacing: { line: 280, before: 0, after: 800 },
                children: [
                  new TextRun({
                    text: `${school.jenjang.includes('TK') ? 'TK' : school.jenjang} ${school.namaSekolah}`.toUpperCase(),
                    font: bodyFont,
                    size: isNarrow ? 22 : 24,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { line: 260, before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: school.namaKepalaSekolah.toUpperCase(),
                    font: headingFont,
                    bold: true,
                    underline: { type: UnderlineType.SINGLE },
                    size: 22,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { line: 240, before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: school.nipKepalaSekolah || '-',
                    font: headingFont,
                    size: 19,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // ---------------- PAGE 2: KOP + BIODATA + NILAI AGAMA ----------------
  const logoCellW = mmToTwips(24);
  const kopTextW = contentWidthTwips - logoCellW;

  const kopTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: {
      top: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
      bottom: { style: BorderStyle.SINGLE, size: 18, color: '9C5C24' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: logoCellW, type: WidthType.DXA },
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 30, bottom: 80, left: 20, right: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: logoImg
                  ? [
                      new ImageRun({
                        data: logoImg.bytes,
                        type: logoImg.type,
                        transformation: { width: logoImg.width, height: logoImg.height },
                      }),
                    ]
                  : [],
              }),
            ],
          }),
          new TableCell({
            width: { size: kopTextW, type: WidthType.DXA },
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 20, bottom: 80, left: 40, right: 40 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: school.jenjang.toUpperCase(),
                    font: FONT_SERIF,
                    bold: true,
                    size: 27,
                    color: '111827',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: school.namaSekolah.toUpperCase(),
                    font: FONT_SERIF,
                    bold: true,
                    size: 29,
                    color: '111827',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: `NPSN : ${school.npsn}`,
                    font: FONT_SERIF,
                    bold: true,
                    size: 23,
                    color: '111827',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: school.alamat,
                    font: FONT_SANS,
                    size: 16,
                    color: '334155',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const labelW = mmToTwips(24);
  const valW = Math.floor((contentWidthTwips - mmToTwips(6)) / 2) - labelW;
  const gapW = mmToTwips(6);

  const metaCellLabel = (txt: string) =>
    new TableCell({
      width: { size: labelW, type: WidthType.DXA },
      borders: NO_BORDERS,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 25, bottom: 25, left: 0, right: 40 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({ text: txt, font: bodyFont, size: isNarrow ? 20 : 22, color: 'B45309' }),
          ],
        }),
      ],
    });

  const metaCellVal = (txt: string) =>
    new TableCell({
      width: { size: valW, type: WidthType.DXA },
      borders: makeCellBorder('D5A373', 4),
      shading: { type: ShadingType.CLEAR, fill: 'E5ECD6', color: 'auto' },
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 30, bottom: 30, left: 90, right: 80 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({ text: txt || '-', font: bodyFont, size: isNarrow ? 20 : 22, color: '1E1E1E' }),
          ],
        }),
      ],
    });

  const metaGapCell = () =>
    new TableCell({
      width: { size: gapW, type: WidthType.DXA },
      borders: NO_BORDERS,
      children: [new Paragraph({ children: [] })],
    });

  const makeMetaRow = (l1: string, v1: string, l2: string, v2: string) =>
    new TableRow({
      children: [metaCellLabel(l1), metaCellVal(v1), metaGapCell(), metaCellLabel(l2), metaCellVal(v2)],
    });

  const metaGridTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      makeMetaRow('Nama', student.identity.namaAnak, 'Kelas', student.healthMeta.kelas),
      makeMetaRow('NIK', student.identity.nik, 'Fase', student.healthMeta.fase),
      makeMetaRow(
        'Tahun Ajaran',
        student.healthMeta.tahunAjaran,
        'Semester',
        student.healthMeta.semester,
      ),
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 5,
            borders: NO_BORDERS,
            margins: { top: 30, bottom: 30 },
            children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
          }),
        ],
      }),
      makeMetaRow(
        'Tinggi Badan',
        student.healthMeta.tinggiBadan,
        'Berat Badan',
        student.healthMeta.beratBadan,
      ),
      makeMetaRow('Mata', student.healthMeta.mata, 'Hidung', student.healthMeta.hidung),
      makeMetaRow('Telinga', student.healthMeta.telinga, 'Gigi', student.healthMeta.gigi),
    ],
  });

  // Nilai Agama Table
  const agamaCol1W = Math.floor(contentWidthTwips * 0.34);
  const agamaCol2W = contentWidthTwips - agamaCol1W;

  const nilaiAgamaTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: makeCellBorder('BA9048', 6),
    rows: [
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, fill: 'BA9048', color: 'auto' },
            borders: makeCellBorder('BA9048', 6),
            margins: { top: 55, bottom: 55, left: 100, right: 100 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'Nilai Agama dan Budi Pekerti',
                    font: bodyFont,
                    bold: isNarrow,
                    size: isNarrow ? 24 : 26,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: agamaCol1W, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F2DFB8', color: 'auto' },
            borders: makeCellBorder('D6BA82', 4),
            margins: { top: 50, bottom: 50, left: 90, right: 90 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'Aspek Pembiasaan',
                    font: headingFont,
                    bold: true,
                    size: 20,
                    color: '1E1E1E',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: agamaCol2W, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F2DFB8', color: 'auto' },
            borders: makeCellBorder('D6BA82', 4),
            margins: { top: 50, bottom: 50, left: 90, right: 90 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'Deskripsi Perkembangan Anak',
                    font: headingFont,
                    bold: true,
                    size: 20,
                    color: '1E1E1E',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      ...student.nilaiAgamaAspects.map((item, idx) => {
        const bg = idx % 2 === 1 ? 'F6EBD4' : 'FCF8EE';
        return new TableRow({
          children: [
            new TableCell({
              width: { size: agamaCol1W, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: bg, color: 'auto' },
              borders: makeCellBorder('E7D3AA', 4),
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 50, bottom: 50, left: 100, right: 100 },
              children: [
                new Paragraph({
                  spacing: { line: 260, before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: item.aspek,
                      font: headingFont,
                      bold: true,
                      size: 19,
                      color: '1E1E1E',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: agamaCol2W, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: bg, color: 'auto' },
              borders: makeCellBorder('E7D3AA', 4),
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 50, bottom: 50, left: 105, right: 105 },
              children: [
                new Paragraph({
                  spacing: { line: 270, before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: item.deskripsi || '-',
                      font: bodyFont,
                      size: isNarrow ? 20 : 21,
                      color: '1E1E1E',
                    }),
                  ],
                }),
              ],
            }),
          ],
        });
      }),
      ...(agamaPhotosTable
        ? [
            new TableRow({
              children: [
                new TableCell({
                  columnSpan: 2,
                  shading: { type: ShadingType.CLEAR, fill: 'FFFFFF', color: 'auto' },
                  borders: makeCellBorder('BA9048', 6),
                  margins: { top: 40, bottom: 55, left: 45, right: 45 },
                  children: [agamaPhotosTable],
                }),
              ],
            }),
          ]
        : []),
    ],
  });

  // Section Box Builder — photos follow text tightly without excess gap
  const buildSectionBoxTable = (
    title: string,
    headerColor: string,
    bodyFill: string,
    description: string,
    photoTable: Table | null,
  ) =>
    new Table({
      width: { size: contentWidthTwips, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: makeCellBorder(headerColor, 6),
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: contentWidthTwips, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: headerColor, color: 'auto' },
              borders: makeCellBorder(headerColor, 6),
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: title,
                      font: bodyFont,
                      bold: isNarrow,
                      size: isNarrow ? 24 : 26,
                      color: 'FFFFFF',
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              width: { size: contentWidthTwips, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: bodyFill, color: 'auto' },
              borders: photoTable
                ? {
                    top: { style: BorderStyle.SINGLE, size: 6, color: headerColor },
                    left: { style: BorderStyle.SINGLE, size: 6, color: headerColor },
                    right: { style: BorderStyle.SINGLE, size: 6, color: headerColor },
                    bottom: NO_BORDER,
                  }
                : makeCellBorder(headerColor, 6),
              margins: { top: 85, bottom: photoTable ? 45 : 100, left: 140, right: 140 },
              children: makeParagraphLines(description, bodyFont, isNarrow ? 21 : 22, 295, 70),
            }),
          ],
        }),
        ...(photoTable
          ? [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: contentWidthTwips, type: WidthType.DXA },
                    shading: { type: ShadingType.CLEAR, fill: 'FFFFFF', color: 'auto' },
                    borders: {
                      top: NO_BORDER,
                      left: { style: BorderStyle.SINGLE, size: 6, color: headerColor },
                      right: { style: BorderStyle.SINGLE, size: 6, color: headerColor },
                      bottom: { style: BorderStyle.SINGLE, size: 6, color: headerColor },
                    },
                    margins: { top: 35, bottom: 60, left: 50, right: 50 },
                    children: [photoTable],
                  }),
                ],
              }),
            ]
          : []),
      ],
    });

  // ---------------- PAGE 4: REFLEKSI ORANG TUA/WALI ----------------
  const refleksiItems = [
    { num: '1.', q: student.refleksiOrtu.pertanyaan1, a: student.refleksiOrtu.jawaban1 },
    { num: '2.', q: student.refleksiOrtu.pertanyaan2, a: student.refleksiOrtu.jawaban2 },
    { num: '3.', q: student.refleksiOrtu.pertanyaan3, a: student.refleksiOrtu.jawaban3 },
  ];

  const refleksiTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: makeCellBorder('E67E22', 6),
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: contentWidthTwips, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'E67E22', color: 'auto' },
            borders: makeCellBorder('E67E22', 6),
            margins: { top: 60, bottom: 60, left: 100, right: 100 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'Refleksi Orang Tua/Wali',
                    font: bodyFont,
                    bold: isNarrow,
                    size: isNarrow ? 24 : 26,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      ...refleksiItems.map((item) => {
        const lines = item.q.split('\n');
        return new TableRow({
          children: [
            new TableCell({
              width: { size: contentWidthTwips, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'FCE8D5', color: 'auto' },
              borders: makeCellBorder('F0BE90', 4),
              margins: { top: 90, bottom: item.a ? 120 : 850, left: 140, right: 140 },
              children: [
                new Paragraph({
                  spacing: { line: 285, before: 0, after: 20 },
                  children: [
                    new TextRun({
                      text: `${item.num}  `,
                      font: headingFont,
                      bold: true,
                      size: 20,
                      color: '1E1E1E',
                    }),
                    new TextRun({
                      text: lines[0],
                      font: bodyFont,
                      size: isNarrow ? 21 : 22,
                      color: '1E1E1E',
                    }),
                  ],
                }),
                ...(lines[1]
                  ? [
                      new Paragraph({
                        indent: { left: 320 },
                        spacing: { line: 265, before: 0, after: 40 },
                        children: [
                          new TextRun({
                            text: lines[1],
                            font: bodyFont,
                            italics: true,
                            size: isNarrow ? 20 : 21,
                            color: '4A3728',
                          }),
                        ],
                      }),
                    ]
                  : []),
                ...(item.a
                  ? [
                      new Paragraph({
                        indent: { left: 320 },
                        spacing: { line: 285, before: 30, after: 0 },
                        children: [
                          new TextRun({
                            text: item.a,
                            font: bodyFont,
                            size: isNarrow ? 21 : 22,
                            color: '1E293B',
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
          ],
        });
      }),
    ],
  });

  // ---------------- PAGE 5: KETIDAKHADIRAN & SIGNATURES ----------------
  const absentColW = Math.floor(contentWidthTwips / 3);
  const ketidakhadiranTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: makeCellBorder('8D877E', 6),
    rows: [
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 3,
            shading: { type: ShadingType.CLEAR, fill: '8D877E', color: 'auto' },
            borders: makeCellBorder('8D877E', 6),
            margins: { top: 60, bottom: 60, left: 100, right: 100 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'Ketidakhadiran',
                    font: bodyFont,
                    bold: isNarrow,
                    size: isNarrow ? 23 : 25,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: ['Sakit', 'Izin', 'Tanpa Keterangan'].map(
          (header) =>
            new TableCell({
              width: { size: absentColW, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'F5F3F0', color: 'auto' },
              borders: makeCellBorder('B8B2A9', 4),
              margins: { top: 55, bottom: 55, left: 120, right: 100 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: header,
                      font: headingFont,
                      bold: true,
                      size: 20,
                      color: '1E1E1E',
                    }),
                  ],
                }),
              ],
            }),
        ),
      }),
      new TableRow({
        children: [
          student.ketidakhadiran.sakit || '0 Hari',
          student.ketidakhadiran.izin || '0 Hari',
          student.ketidakhadiran.tanpaKeterangan || '0 Hari',
        ].map(
          (val) =>
            new TableCell({
              width: { size: absentColW, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'FFFFFF', color: 'auto' },
              borders: makeCellBorder('B8B2A9', 4),
              margins: { top: 65, bottom: 65, left: 120, right: 100 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: val,
                      font: bodyFont,
                      size: isNarrow ? 21 : 22,
                      color: '1E1E1E',
                    }),
                  ],
                }),
              ],
            }),
        ),
      }),
    ],
  });

  const signColW = Math.floor(contentWidthTwips / 2);
  const signatureTable = new Table({
    width: { size: contentWidthTwips, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: signColW, type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 60, left: 100, right: 100 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [new TextRun({ text: ' ', font: bodyFont, size: isNarrow ? 22 : 24 })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 900 },
                children: [
                  new TextRun({ text: 'Orang Tua/Wali', font: bodyFont, size: isNarrow ? 22 : 24 }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: (
                      student.identity.namaAyah ||
                      student.identity.namaIbu ||
                      '.........................'
                    ).toUpperCase(),
                    font: headingFont,
                    bold: true,
                    underline: { type: UnderlineType.SINGLE },
                    size: 21,
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: signColW, type: WidthType.DXA },
            borders: NO_BORDERS,
            margins: { top: 60, left: 320, right: 80 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: school.tempatTanggal,
                    font: bodyFont,
                    size: isNarrow ? 22 : 24,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 900 },
                children: [
                  new TextRun({ text: 'Guru Kelas,', font: bodyFont, size: isNarrow ? 22 : 24 }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: school.namaGuruKelas.toUpperCase(),
                    font: headingFont,
                    bold: true,
                    underline: { type: UnderlineType.SINGLE },
                    size: 21,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: school.nipGuruKelas || '-',
                    font: headingFont,
                    size: 19,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    creator: 'SiRaport PAUD',
    title: `Raport ${student.identity.namaAnak}`,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: mmToTwips(dims.width),
              height: mmToTwips(dims.height),
            },
            margin: {
              top: marginTopTwips,
              right: marginRightTwips,
              bottom: marginBottomTwips,
              left: marginLeftTwips,
            },
            ...(showBorder
              ? {
                  borders: {
                    pageBorderTop: { style: BorderStyle.SINGLE, size: 12, color: 'E5A978', space: 18 },
                    pageBorderRight: { style: BorderStyle.SINGLE, size: 12, color: 'E5A978', space: 18 },
                    pageBorderBottom: { style: BorderStyle.SINGLE, size: 12, color: 'E5A978', space: 18 },
                    pageBorderLeft: { style: BorderStyle.SINGLE, size: 12, color: 'E5A978', space: 18 },
                  },
                }
              : {}),
          },
        },
        children: [
          // PAGE 1
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 40, after: 240 },
            children: [
              new TextRun({
                text: 'DATA DIRI ANAK',
                font: headingFont,
                bold: true,
                size: 30,
                color: 'C25E1A',
              }),
            ],
          }),
          identityTable,
          new Paragraph({ spacing: { before: 420, after: 0 }, children: [] }),
          page1FooterTable,

          // PAGE 2
          new Paragraph({ children: [new PageBreak()] }),
          kopTable,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 120 },
            children: [
              new TextRun({
                text: 'LAPORAN HASIL BELAJAR PESERTA DIDIK',
                font: headingFont,
                bold: true,
                size: 23,
                color: 'C25E1A',
              }),
            ],
          }),
          metaGridTable,
          new Paragraph({ spacing: { before: 130, after: 0 }, children: [] }),
          nilaiAgamaTable,

          // PAGE 3
          new Paragraph({ children: [new PageBreak()] }),
          buildSectionBoxTable(
            'Jati Diri',
            '5B3A70',
            'EDE6F2',
            student.jatiDiriDescription,
            jatiDiriPhotosTable,
          ),
          new Paragraph({ spacing: { before: 180, after: 0 }, children: [] }),
          buildSectionBoxTable(
            'Dasar-Dasar Literasi, Matematika, Sains, Rekayasa, Teknologi, dan Seni',
            '23748C',
            'DCEFF4',
            student.literasiSainsDescription,
            literasiPhotosTable,
          ),

          // PAGE 4
          new Paragraph({ children: [new PageBreak()] }),
          buildSectionBoxTable(
            student.kokurikulerTitle || 'Kokurikuler',
            '8E2430',
            'F6DEE0',
            student.kokurikulerDescription,
            kokuPhotosTable,
          ),
          new Paragraph({ spacing: { before: 200, after: 0 }, children: [] }),
          refleksiTable,

          // PAGE 5
          new Paragraph({ children: [new PageBreak()] }),
          buildSectionBoxTable(
            'Informasi Mengenai Perkembangan Anak',
            '4F7932',
            'D6E8CE',
            student.informasiPerkembanganDescription,
            null,
          ),
          new Paragraph({ spacing: { before: 260, after: 0 }, children: [] }),
          ketidakhadiranTable,
          new Paragraph({ spacing: { before: 340, after: 0 }, children: [] }),
          signatureTable,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 0 },
            children: [
              new TextRun({
                text: 'Mengetahui,',
                font: bodyFont,
                size: isNarrow ? 22 : 24,
                color: '1E1E1E',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 880 },
            children: [
              new TextRun({
                text: `KEPALA ${school.jenjang.includes('TK') ? 'TK' : school.jenjang.toUpperCase()} ${school.namaSekolah.toUpperCase()}`,
                font: bodyFont,
                size: isNarrow ? 22 : 24,
                color: '1E1E1E',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 20 },
            children: [
              new TextRun({
                text: school.namaKepalaSekolah.toUpperCase(),
                font: headingFont,
                bold: true,
                underline: { type: UnderlineType.SINGLE },
                size: 21,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: school.nipKepalaSekolah || '-',
                font: headingFont,
                size: 19,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const safeName =
    fileName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'RAPORT_SISWA';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
