export type PaperSize = 'F4';
export type FontPreset = 'template' | 'arial-narrow';
export type PhotoFitMode = 'contain' | 'cover';

export interface MarginConfig {
  top: number; // mm
  right: number; // mm
  bottom: number; // mm
  left: number; // mm
}

export interface PageSettings {
  paperSize: PaperSize;
  margins: MarginConfig;
  showBorder: boolean;
  showDecorations: boolean;
  fontPreset: FontPreset;
  fontSizeDeltaPt?: number;
  lineHeightScale?: number;
  sectionSpacingScale?: number;
  photoHeightMm?: number;
  photoFitMode?: PhotoFitMode;
}

export interface SchoolProfile {
  jenjang: string;
  namaSekolah: string;
  npsn: string;
  alamat: string;
  tempatTanggal: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  namaGuruKelas: string;
  nipGuruKelas: string;
  logoDataUrl: string;
}

export interface StudentIdentity {
  namaAnak: string;
  namaPanggilan: string;
  nik: string;
  nisn: string;
  jenisKelamin: string;
  tempatTanggalLahir: string;
  agama: string;
  anakKe: string;
  namaAyah: string;
  namaIbu: string;
  nomorHp: string;
  pekerjaanAyah: string;
  pekerjaanIbu: string;
  jalanDesa: string;
  kecamatan: string;
  kabupatenKota: string;
  provinsi: string;
  kodePos: string;
  fotoSiswa: string;
}

export interface StudentHealthMeta {
  kelas: string;
  fase: string;
  tahunAjaran: string;
  semester: string;
  tinggiBadan: string;
  beratBadan: string;
  mata: string;
  hidung: string;
  telinga: string;
  gigi: string;
}

export interface NilaiAgamaAspect {
  id: string;
  aspek: string;
  deskripsi: string;
}

export interface RefleksiOrtu {
  pertanyaan1: string;
  jawaban1: string;
  pertanyaan2: string;
  jawaban2: string;
  pertanyaan3: string;
  jawaban3: string;
}

export interface Ketidakhadiran {
  sakit: string;
  izin: string;
  tanpaKeterangan: string;
}

export interface RaportStudentRecord {
  id: string;
  updatedAt: string;
  identity: StudentIdentity;
  healthMeta: StudentHealthMeta;
  nilaiAgamaAspects: NilaiAgamaAspect[];
  nilaiAgamaNotes: string;
  nilaiAgamaPhotos: string[];
  jatiDiriDescription: string;
  jatiDiriNotes: string;
  jatiDiriPhotos: string[];
  literasiSainsDescription: string;
  literasiSainsNotes: string;
  literasiSainsPhotos: string[];
  kokurikulerTitle: string;
  kokurikulerDescription: string;
  kokurikulerNotes: string;
  kokurikulerPhotos: string[];
  refleksiOrtu: RefleksiOrtu;
  informasiPerkembanganDescription: string;
  informasiPerkembanganNotes: string;
  ketidakhadiran: Ketidakhadiran;
}

export interface AppWorkspaceState {
  school: SchoolProfile;
  pageSettings: PageSettings;
  students: RaportStudentRecord[];
  activeStudentId: string;
}

export const PAPER_DIMENSIONS_MM: Record<PaperSize, { width: number; height: number; label: string }> = {
  F4: { width: 215.9, height: 330.2, label: 'F4 / Folio (215.9 × 330.2 mm)' },
};

export const DEFAULT_SCHOOL_LOGO_URL = '/assets/aistudio/logo_291f2a35.jpg';
export const DEFAULT_PAGE_DECORATION_URL = '/assets/aistudio/background_b4d4af88.bmp';

export const DEFAULT_SCHOOL_PROFILE: SchoolProfile = {
  jenjang: 'TAMAN KANAK-KANAK (TK)',
  namaSekolah: 'BINA INSAN MULIA',
  npsn: '70002056',
  alamat: 'Jl. Sidodadi II No. 45 RT.02 RW.01 Desa Blayu Kecamatan Wajak Kabupaten Malang',
  tempatTanggal: 'Wajak, 20 Desember 2025',
  namaKepalaSekolah: 'SUKALINA',
  nipKepalaSekolah: '-',
  namaGuruKelas: 'YAYUK INANI',
  nipGuruKelas: '-',
  logoDataUrl: '',
};

export const DEFAULT_PAGE_SETTINGS: PageSettings = {
  paperSize: 'F4',
  margins: {
    top: 16,
    right: 25,
    bottom: 24,
    left: 34,
  },
  showBorder: true,
  showDecorations: true,
  fontPreset: 'template',
  fontSizeDeltaPt: 0,
  lineHeightScale: 1.42,
  sectionSpacingScale: 1.0,
  photoHeightMm: 35,
  photoFitMode: 'contain',
};

export function createSampleRaportData(): RaportStudentRecord {
  return {
    id: 'sample-azza',
    updatedAt: new Date().toISOString(),
    identity: {
      namaAnak: "ZAINAB MU'ADZAH",
      namaPanggilan: 'Azza',
      nik: '3507082303200004',
      nisn: '-',
      jenisKelamin: 'Perempuan',
      tempatTanggalLahir: 'Malang, 23 Maret 2020',
      agama: 'Islam',
      anakKe: '1 dari 2',
      namaAyah: 'IWAN NUR MUSTOFA HIDAYAT',
      namaIbu: 'SYINTIA NUR FADILAH',
      nomorHp: '0858-0000-7929',
      pekerjaanAyah: 'Wiraswasta',
      pekerjaanIbu: 'Mengurus Rumah Tangga',
      jalanDesa: 'Dusun Patuk RT 23 RW 09',
      kecamatan: 'Wajak',
      kabupatenKota: 'Kab. Malang',
      provinsi: 'Jawa Timur',
      kodePos: '65173',
      fotoSiswa: '',
    },
    healthMeta: {
      kelas: 'B (5-6 Tahun)',
      fase: 'Fondasi',
      tahunAjaran: '2025/2026',
      semester: '1 (Gasal)',
      tinggiBadan: '114 cm (Normal)',
      beratBadan: '20 Kg (Normal)',
      mata: 'Baik',
      hidung: 'Baik',
      telinga: 'Baik',
      gigi: 'Baik',
    },
    nilaiAgamaAspects: [
      {
        id: 'ibadah',
        aspek: 'Pembiasaan Ibadah',
        deskripsi:
          'Azza terbiasa membaca doa harian dan menirukan gerakan sholat sederhana dengan tertib dan penuh semangat.',
      },
      {
        id: 'quran',
        aspek: "Pembiasaan Al-Qur'an & Hadis",
        deskripsi:
          'Azza mampu mengikuti pembacaan dan menghafal beberapa surat pendek serta mulai mengenal hadis sederhana dengan bimbingan guru.',
      },
      {
        id: 'asmaul',
        aspek: 'Pembiasaan Mengenal Asmaul Husna',
        deskripsi:
          'Azza dapat menyebutkan beberapa Asmaul Husna dan menunjukkan rasa kagum terhadap kebesaran Allah melalui kegiatan bernyanyi dan berdoa.',
      },
      {
        id: 'akhlak',
        aspek: 'Pembiasaan Akhlak & Adab',
        deskripsi:
          'Azza membiasakan sikap sopan santun, bersalaman dengan teman, dan menunjukkan perilaku saling menghormati dalam kegiatan sehari-hari.',
      },
      {
        id: 'disiplin',
        aspek: 'Pembiasaan Disiplin & Tanggung Jawab',
        deskripsi:
          'Azza mengikuti kegiatan dengan tertib serta menunjukkan tanggung jawab melalui kegiatan menjaga kebersihan bersama teman.',
      },
      {
        id: 'nasionalisme',
        aspek: 'Pembiasaan Nasionalisme',
        deskripsi:
          'Azza mengikuti kegiatan upacara dengan tertib dan mampu menyanyikan lagu nasional dengan penuh semangat.',
      },
    ],
    nilaiAgamaNotes:
      'Sudah tertib berdoa harian dan gerakan sholat, hafal surat pendek, sopan bersalaman dengan teman, ikut piket kebersihan dan upacara.',
    nilaiAgamaPhotos: [],
    jatiDiriDescription:
      'Azza menunjukkan perkembangan jati diri yang baik sesuai dengan usianya. Ia mampu mengenali dan menyebutkan identitas dirinya, seperti nama lengkap dan usia serta alamat rumah. Azza mulai menunjukkan kemandirian dalam kegiatan sehari-hari di sekolah, seperti memakai dan melepas sepatu sendiri, merapikan barang, serta membereskan mainan setelah digunakan.\n\nDalam interaksi sosial, Azza dapat berkomunikasi dengan baik dan menunjukkan sikap percaya diri saat berpartisipasi dalam kegiatan kelompok maupun tampil di depan kelas. Ia mampu mengikuti aturan sederhana, menunggu giliran, serta menunjukkan tanggung jawab terhadap tugas yang diberikan. Azza juga mulai mengenali dan mengekspresikan perasaannya, serta berusaha menyesuaikan diri dengan lingkungan sekolah dengan sikap yang positif.',
    jatiDiriNotes:
      'Mandiri melepas/memakai sepatu dan membereskan mainan, percaya diri tampil di depan kelas, mau bergantian saat bermain.',
    jatiDiriPhotos: [],
    literasiSainsDescription:
      'Azza menunjukkan ketertarikan dalam kegiatan literasi melalui mendengarkan cerita dan melihat buku bergambar. Ia mulai mengenali huruf dan simbol serta menceritakan kembali isi cerita dengan bahasanya sendiri. Dalam kegiatan matematika, Azza mengeksplorasi konsep bilangan dengan menghitung dan mengelompokkan benda berdasarkan bentuk geometri, warna, dan ukuran melalui kegiatan bermain.\n\nPada kegiatan sains dan rekayasa, Azza antusias melakukan percobaan sederhana dan mengamati perubahan yang terjadi. Ia mengajukan pertanyaan sederhana dan mencoba menemukan solusi melalui eksplorasi. Dalam pemanfaatan teknologi, Azza mampu menggunakan alat bantu pembelajaran dan mengikuti langkah-langkah kegiatan dengan bimbingan guru. Kreativitas Azza tampak dalam kegiatan seni seperti menggambar, mewarnai, bernyanyi, dan berkarya sesuai imajinasinya.',
    literasiSainsNotes:
      'Antusias mendengarkan cerita, mulai mengenal huruf dan menghitung benda berdasarkan warna/ukuran, suka mewarnai dan membuat karya.',
    literasiSainsPhotos: [],
    kokurikulerTitle: 'Kokurikuler: Memasak Sederhana (Cooking Class)',
    kokurikulerDescription:
      'Azza menunjukkan antusiasme yang tinggi dalam kegiatan cooking class dengan tema makanan kesukaanku. Ia mampu mengikuti instruksi guru dengan baik, seperti mencuci tangan sebelum kegiatan, mengenali bahan makanan, serta menggunakan alat sederhana dengan aman dan hati-hati. Azza dapat bekerja sama dengan teman-temannya, menunggu giliran, dan saling membantu selama proses kegiatan berlangsung. Melalui kegiatan ini, Azza belajar mengenal jenis makanan sehat, melatih kemandirian, koordinasi motorik halus, serta menumbuhkan rasa percaya diri dan tanggung jawab. Azza juga menunjukkan rasa syukur atas makanan yang dibuat dan dinikmati bersama.',
    kokurikulerNotes:
      'Cooking class tema makanan kesukaanku: cuci tangan sebelum mulai, mengenal bahan sehat, bekerja sama membuat adonan bersama teman.',
    kokurikulerPhotos: [],
    refleksiOrtu: {
      pertanyaan1:
        'Apa yang sudah berkembang pada diri anak saya?\n(contoh: kemandirian, keberanian berbicara, kebiasaan berdoa, rasa ingin tahu)',
      jawaban1: '',
      pertanyaan2:
        'Apa saja yang masih perlu dikembangkan pada diri anak saya?\n(contoh: pengelolaan emosi, kesabaran, fokus, kemampuan bekerja sama)',
      jawaban2: '',
      pertanyaan3:
        'Langkah-langkah apa yang dapat saya lakukan untuk membantu anak saya mengembangkan hal tersebut?\n(contoh: membiasakan rutinitas, memberi contoh, mendampingi anak saat bermain dan belajar)',
      jawaban3: '',
    },
    informasiPerkembanganDescription:
      'Azza menunjukkan perkembangan yang baik dan konsisten dalam berbagai aspek. Ia aktif, antusias, dan memiliki rasa ingin tahu yang tinggi. Azza sudah mandiri dalam kegiatan sehari-hari, percaya diri saat berpartisipasi dalam kegiatan kelas, serta menunjukkan sikap sopan kepada guru dan teman. Kemampuan literasi dan numerasi awal berkembang melalui kegiatan bermain dan eksplorasi. Azza masih memerlukan bimbingan dalam mengelola emosi saat menghadapi situasi tertentu, dan akan terus didampingi melalui pembiasaan sikap positif. Secara umum, Azza siap melanjutkan tahap perkembangan berikutnya dengan dukungan guru dan orang tua.',
    informasiPerkembanganNotes:
      'Aktif dan konsisten berkembang, mandiri & sopan, perlu pendampingan mengelola emosi saat situasi tertentu, siap ke tahap berikutnya.',
    ketidakhadiran: {
      sakit: '2 Hari',
      izin: '2 Hari',
      tanpaKeterangan: '0 Hari',
    },
  };
}

export function createEmptyRaportData(indexNumber: number): RaportStudentRecord {
  const id = `siswa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    updatedAt: new Date().toISOString(),
    identity: {
      namaAnak: `PESERTA DIDIK ${indexNumber}`,
      namaPanggilan: `Siswa ${indexNumber}`,
      nik: '',
      nisn: '-',
      jenisKelamin: 'Perempuan',
      tempatTanggalLahir: '',
      agama: 'Islam',
      anakKe: '1 dari 1',
      namaAyah: '',
      namaIbu: '',
      nomorHp: '',
      pekerjaanAyah: '',
      pekerjaanIbu: '',
      jalanDesa: '',
      kecamatan: '',
      kabupatenKota: '',
      provinsi: '',
      kodePos: '',
      fotoSiswa: '',
    },
    healthMeta: {
      kelas: 'B (5-6 Tahun)',
      fase: 'Fondasi',
      tahunAjaran: '2025/2026',
      semester: '1 (Gasal)',
      tinggiBadan: '- cm (Normal)',
      beratBadan: '- Kg (Normal)',
      mata: 'Baik',
      hidung: 'Baik',
      telinga: 'Baik',
      gigi: 'Baik',
    },
    nilaiAgamaAspects: [
      { id: 'ibadah', aspek: 'Pembiasaan Ibadah', deskripsi: '' },
      { id: 'quran', aspek: "Pembiasaan Al-Qur'an & Hadis", deskripsi: '' },
      { id: 'asmaul', aspek: 'Pembiasaan Mengenal Asmaul Husna', deskripsi: '' },
      { id: 'akhlak', aspek: 'Pembiasaan Akhlak & Adab', deskripsi: '' },
      { id: 'disiplin', aspek: 'Pembiasaan Disiplin & Tanggung Jawab', deskripsi: '' },
      { id: 'nasionalisme', aspek: 'Pembiasaan Nasionalisme', deskripsi: '' },
    ],
    nilaiAgamaNotes: '',
    nilaiAgamaPhotos: [],
    jatiDiriDescription: '',
    jatiDiriNotes: '',
    jatiDiriPhotos: [],
    literasiSainsDescription: '',
    literasiSainsNotes: '',
    literasiSainsPhotos: [],
    kokurikulerTitle: 'Kokurikuler: Projek Pembelajaran',
    kokurikulerDescription: '',
    kokurikulerNotes: '',
    kokurikulerPhotos: [],
    refleksiOrtu: {
      pertanyaan1:
        'Apa yang sudah berkembang pada diri anak saya?\n(contoh: kemandirian, keberanian berbicara, kebiasaan berdoa, rasa ingin tahu)',
      jawaban1: '',
      pertanyaan2:
        'Apa saja yang masih perlu dikembangkan pada diri anak saya?\n(contoh: pengelolaan emosi, kesabaran, fokus, kemampuan bekerja sama)',
      jawaban2: '',
      pertanyaan3:
        'Langkah-langkah apa yang dapat saya lakukan untuk membantu anak saya mengembangkan hal tersebut?\n(contoh: membiasakan rutinitas, memberi contoh, mendampingi anak saat bermain dan belajar)',
      jawaban3: '',
    },
    informasiPerkembanganDescription: '',
    informasiPerkembanganNotes: '',
    ketidakhadiran: {
      sakit: '0 Hari',
      izin: '0 Hari',
      tanpaKeterangan: '0 Hari',
    },
  };
}
