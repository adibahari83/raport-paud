import * as XLSX from 'xlsx';
import {
  createEmptyRaportData,
  createSampleRaportData,
  type RaportStudentRecord,
} from '../types/raport';

const EXCEL_COLUMNS = [
  { key: 'namaAnak', header: 'Nama Lengkap Anak', width: 26 },
  { key: 'namaPanggilan', header: 'Nama Panggilan', width: 16 },
  { key: 'nik', header: 'NIK', width: 20 },
  { key: 'nisn', header: 'NISN/NIS', width: 16 },
  { key: 'jenisKelamin', header: 'Jenis Kelamin', width: 14 },
  { key: 'tempatTanggalLahir', header: 'Tempat, Tanggal Lahir', width: 24 },
  { key: 'agama', header: 'Agama', width: 12 },
  { key: 'anakKe', header: 'Anak ke', width: 12 },
  { key: 'namaAyah', header: 'Nama Ayah', width: 24 },
  { key: 'namaIbu', header: 'Nama Ibu', width: 24 },
  { key: 'nomorHp', header: 'Nomor HP', width: 16 },
  { key: 'pekerjaanAyah', header: 'Pekerjaan Ayah', width: 18 },
  { key: 'pekerjaanIbu', header: 'Pekerjaan Ibu', width: 22 },
  { key: 'jalanDesa', header: 'Nama Jalan/Desa', width: 24 },
  { key: 'kecamatan', header: 'Kecamatan', width: 16 },
  { key: 'kabupatenKota', header: 'Kabupaten/Kota', width: 18 },
  { key: 'provinsi', header: 'Provinsi', width: 16 },
  { key: 'kodePos', header: 'Kode Pos', width: 12 },
  { key: 'kelas', header: 'Kelas', width: 16 },
  { key: 'fase', header: 'Fase', width: 12 },
  { key: 'tahunAjaran', header: 'Tahun Ajaran', width: 14 },
  { key: 'semester', header: 'Semester', width: 14 },
  { key: 'tinggiBadan', header: 'Tinggi Badan', width: 16 },
  { key: 'beratBadan', header: 'Berat Badan', width: 16 },
  { key: 'mata', header: 'Mata', width: 10 },
  { key: 'hidung', header: 'Hidung', width: 10 },
  { key: 'telinga', header: 'Telinga', width: 10 },
  { key: 'gigi', header: 'Gigi', width: 10 },
  { key: 'sakit', header: 'Sakit', width: 10 },
  { key: 'izin', header: 'Izin', width: 10 },
  { key: 'tanpaKeterangan', header: 'Tanpa Keterangan', width: 16 },
] as const;

type ColumnKey = (typeof EXCEL_COLUMNS)[number]['key'];

function studentToRow(student: RaportStudentRecord): Record<string, string> {
  return {
    'Nama Lengkap Anak': student.identity.namaAnak,
    'Nama Panggilan': student.identity.namaPanggilan,
    NIK: student.identity.nik,
    'NISN/NIS': student.identity.nisn,
    'Jenis Kelamin': student.identity.jenisKelamin,
    'Tempat, Tanggal Lahir': student.identity.tempatTanggalLahir,
    Agama: student.identity.agama,
    'Anak ke': student.identity.anakKe,
    'Nama Ayah': student.identity.namaAyah,
    'Nama Ibu': student.identity.namaIbu,
    'Nomor HP': student.identity.nomorHp,
    'Pekerjaan Ayah': student.identity.pekerjaanAyah,
    'Pekerjaan Ibu': student.identity.pekerjaanIbu,
    'Nama Jalan/Desa': student.identity.jalanDesa,
    Kecamatan: student.identity.kecamatan,
    'Kabupaten/Kota': student.identity.kabupatenKota,
    Provinsi: student.identity.provinsi,
    'Kode Pos': student.identity.kodePos,
    Kelas: student.healthMeta.kelas,
    Fase: student.healthMeta.fase,
    'Tahun Ajaran': student.healthMeta.tahunAjaran,
    Semester: student.healthMeta.semester,
    'Tinggi Badan': student.healthMeta.tinggiBadan,
    'Berat Badan': student.healthMeta.beratBadan,
    Mata: student.healthMeta.mata,
    Hidung: student.healthMeta.hidung,
    Telinga: student.healthMeta.telinga,
    Gigi: student.healthMeta.gigi,
    Sakit: student.ketidakhadiran.sakit,
    Izin: student.ketidakhadiran.izin,
    'Tanpa Keterangan': student.ketidakhadiran.tanpaKeterangan,
  };
}

function buildWorkbookAndDownload(rows: Record<string, string>[], fileName: string, includeGuide: boolean) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows, {
    header: EXCEL_COLUMNS.map((c) => c.header),
  });
  ws['!cols'] = EXCEL_COLUMNS.map((c) => ({ wch: c.width }));
  XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');

  if (includeGuide) {
    const guideRows = [
      { Panduan: '1. Jangan mengubah nama judul kolom pada baris ke-1 di sheet "Data Siswa".' },
      { Panduan: '2. Baris ke-2 adalah contoh pengisian (boleh ditimpa atau dihapus).' },
      { Panduan: '3. Isi data siswa mulai baris ke-2 ke bawah sebanyak yang dibutuhkan.' },
      { Panduan: '4. Untuk NIK, Nomor HP, dan Kode Pos agar angka 0 di depan tidak hilang, awali dengan tanda petik satu (\') atau format kolom sebagai Text.' },
      { Panduan: '5. Simpan file (.xlsx), lalu klik "Impor Excel" di aplikasi untuk memasukkan semua siswa sekaligus.' },
    ];
    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    wsGuide['!cols'] = [{ wch: 90 }];
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');
  }

  XLSX.writeFile(wb, fileName);
}

export function downloadExcelTemplate() {
  const sample = createSampleRaportData();
  buildWorkbookAndDownload([studentToRow(sample)], 'TEMPLATE_DATA_SISWA_RAPORT.xlsx', true);
}

export function exportStudentsToExcel(students: RaportStudentRecord[]) {
  const rows = students.map(studentToRow);
  const dateStr = new Date().toISOString().slice(0, 10);
  buildWorkbookAndDownload(rows, `DATA_SISWA_RAPORT_${dateStr}.xlsx`, false);
}

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const HEADER_ALIAS_MAP: Record<string, ColumnKey> = {
  namalengkapanak: 'namaAnak',
  namaanak: 'namaAnak',
  nama: 'namaAnak',
  namapanggilan: 'namaPanggilan',
  panggilan: 'namaPanggilan',
  nik: 'nik',
  nisnnis: 'nisn',
  nisn: 'nisn',
  nis: 'nisn',
  jeniskelamin: 'jenisKelamin',
  jk: 'jenisKelamin',
  tempattanggallahir: 'tempatTanggalLahir',
  ttl: 'tempatTanggalLahir',
  agama: 'agama',
  anakke: 'anakKe',
  namaayah: 'namaAyah',
  ayah: 'namaAyah',
  namaibu: 'namaIbu',
  ibu: 'namaIbu',
  nomorhp: 'nomorHp',
  nohp: 'nomorHp',
  hp: 'nomorHp',
  pekerjaanayah: 'pekerjaanAyah',
  pekerjaanibu: 'pekerjaanIbu',
  namajalandesa: 'jalanDesa',
  jalandesa: 'jalanDesa',
  alamat: 'jalanDesa',
  kecamatan: 'kecamatan',
  kabupatenkota: 'kabupatenKota',
  kabupaten: 'kabupatenKota',
  kota: 'kabupatenKota',
  provinsi: 'provinsi',
  kodepos: 'kodePos',
  kelas: 'kelas',
  kelompok: 'kelas',
  fase: 'fase',
  tahunajaran: 'tahunAjaran',
  semester: 'semester',
  tinggibadan: 'tinggiBadan',
  tinggi: 'tinggiBadan',
  beratbadan: 'beratBadan',
  berat: 'beratBadan',
  mata: 'mata',
  hidung: 'hidung',
  telinga: 'telinga',
  gigi: 'gigi',
  sakit: 'sakit',
  izin: 'izin',
  tanpaketerangan: 'tanpaKeterangan',
  alpa: 'tanpaKeterangan',
};

export async function importStudentsFromExcel(
  file: File,
  existingStudents: RaportStudentRecord[],
): Promise<{
  students: RaportStudentRecord[];
  addedCount: number;
  updatedCount: number;
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki lembar kerja (sheet).');
  }

  const ws = wb.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: '',
    raw: false,
  });

  if (rawRows.length === 0) {
    throw new Error('Tidak ada baris data siswa di dalam file Excel.');
  }

  const nextStudents = [...existingStudents];
  let addedCount = 0;
  let updatedCount = 0;

  for (const rawRow of rawRows) {
    const mapped: Partial<Record<ColumnKey, string>> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      const colKey = HEADER_ALIAS_MAP[normalizeHeader(k)];
      if (colKey) {
        mapped[colKey] = String(v ?? '').trim();
      }
    }

    const namaAnak = mapped.namaAnak || '';
    const nik = mapped.nik || '';
    if (!namaAnak && !nik) {
      continue;
    }

    // Match existing by NIK (if non-empty) or exact lowercase Nama Anak
    const matchIndex = nextStudents.findIndex((s) => {
      if (nik && s.identity.nik && s.identity.nik.trim() === nik) return true;
      if (
        namaAnak &&
        s.identity.namaAnak &&
        s.identity.namaAnak.trim().toLowerCase() === namaAnak.toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    if (matchIndex >= 0) {
      const prev = nextStudents[matchIndex];
      nextStudents[matchIndex] = {
        ...prev,
        updatedAt: new Date().toISOString(),
        identity: {
          ...prev.identity,
          namaAnak: mapped.namaAnak || prev.identity.namaAnak,
          namaPanggilan:
            mapped.namaPanggilan ||
            prev.identity.namaPanggilan ||
            (namaAnak ? namaAnak.split(' ')[0] : ''),
          nik: mapped.nik || prev.identity.nik,
          nisn: mapped.nisn || prev.identity.nisn,
          jenisKelamin: mapped.jenisKelamin || prev.identity.jenisKelamin,
          tempatTanggalLahir: mapped.tempatTanggalLahir || prev.identity.tempatTanggalLahir,
          agama: mapped.agama || prev.identity.agama,
          anakKe: mapped.anakKe || prev.identity.anakKe,
          namaAyah: mapped.namaAyah || prev.identity.namaAyah,
          namaIbu: mapped.namaIbu || prev.identity.namaIbu,
          nomorHp: mapped.nomorHp || prev.identity.nomorHp,
          pekerjaanAyah: mapped.pekerjaanAyah || prev.identity.pekerjaanAyah,
          pekerjaanIbu: mapped.pekerjaanIbu || prev.identity.pekerjaanIbu,
          jalanDesa: mapped.jalanDesa || prev.identity.jalanDesa,
          kecamatan: mapped.kecamatan || prev.identity.kecamatan,
          kabupatenKota: mapped.kabupatenKota || prev.identity.kabupatenKota,
          provinsi: mapped.provinsi || prev.identity.provinsi,
          kodePos: mapped.kodePos || prev.identity.kodePos,
        },
        healthMeta: {
          ...prev.healthMeta,
          kelas: mapped.kelas || prev.healthMeta.kelas,
          fase: mapped.fase || prev.healthMeta.fase,
          tahunAjaran: mapped.tahunAjaran || prev.healthMeta.tahunAjaran,
          semester: mapped.semester || prev.healthMeta.semester,
          tinggiBadan: mapped.tinggiBadan || prev.healthMeta.tinggiBadan,
          beratBadan: mapped.beratBadan || prev.healthMeta.beratBadan,
          mata: mapped.mata || prev.healthMeta.mata,
          hidung: mapped.hidung || prev.healthMeta.hidung,
          telinga: mapped.telinga || prev.healthMeta.telinga,
          gigi: mapped.gigi || prev.healthMeta.gigi,
        },
        ketidakhadiran: {
          sakit: mapped.sakit || prev.ketidakhadiran.sakit,
          izin: mapped.izin || prev.ketidakhadiran.izin,
          tanpaKeterangan: mapped.tanpaKeterangan || prev.ketidakhadiran.tanpaKeterangan,
        },
      };
      updatedCount++;
    } else {
      const fresh = createEmptyRaportData(nextStudents.length + 1);
      const firstWord = namaAnak.split(/\s+/)[0] || '';
      fresh.identity = {
        ...fresh.identity,
        namaAnak: namaAnak || `PESERTA DIDIK ${nextStudents.length + 1}`,
        namaPanggilan:
          mapped.namaPanggilan ||
          (firstWord ? firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase() : ''),
        nik,
        nisn: mapped.nisn || '-',
        jenisKelamin: mapped.jenisKelamin || 'Perempuan',
        tempatTanggalLahir: mapped.tempatTanggalLahir || '',
        agama: mapped.agama || 'Islam',
        anakKe: mapped.anakKe || '1 dari 1',
        namaAyah: mapped.namaAyah || '',
        namaIbu: mapped.namaIbu || '',
        nomorHp: mapped.nomorHp || '',
        pekerjaanAyah: mapped.pekerjaanAyah || '',
        pekerjaanIbu: mapped.pekerjaanIbu || '',
        jalanDesa: mapped.jalanDesa || '',
        kecamatan: mapped.kecamatan || '',
        kabupatenKota: mapped.kabupatenKota || '',
        provinsi: mapped.provinsi || '',
        kodePos: mapped.kodePos || '',
      };
      fresh.healthMeta = {
        ...fresh.healthMeta,
        kelas: mapped.kelas || fresh.healthMeta.kelas,
        fase: mapped.fase || fresh.healthMeta.fase,
        tahunAjaran: mapped.tahunAjaran || fresh.healthMeta.tahunAjaran,
        semester: mapped.semester || fresh.healthMeta.semester,
        tinggiBadan: mapped.tinggiBadan || fresh.healthMeta.tinggiBadan,
        beratBadan: mapped.beratBadan || fresh.healthMeta.beratBadan,
        mata: mapped.mata || 'Baik',
        hidung: mapped.hidung || 'Baik',
        telinga: mapped.telinga || 'Baik',
        gigi: mapped.gigi || 'Baik',
      };
      fresh.ketidakhadiran = {
        sakit: mapped.sakit || '0 Hari',
        izin: mapped.izin || '0 Hari',
        tanpaKeterangan: mapped.tanpaKeterangan || '0 Hari',
      };
      nextStudents.push(fresh);
      addedCount++;
    }
  }

  if (addedCount === 0 && updatedCount === 0) {
    throw new Error(
      'Tidak ada baris valid yang terbaca. Pastikan kolom "Nama Lengkap Anak" terisi dan gunakan template Excel dari aplikasi.',
    );
  }

  return {
    students: nextStudents,
    addedCount,
    updatedCount,
  };
}
