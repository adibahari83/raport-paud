import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  createEmptyRaportData,
  createSampleRaportData,
  DEFAULT_PAGE_SETTINGS,
  DEFAULT_SCHOOL_PROFILE,
  PAPER_DIMENSIONS_MM,
  type AppWorkspaceState,
  type RaportStudentRecord,
} from './types/raport';
import { RaportPreview } from './components/RaportPreview';
import { StudentFormEditor } from './components/StudentFormEditor';
import { PaperAndSchoolPanel } from './components/PaperAndSchoolPanel';
import { exportRaportToPdf } from './utils/mediaAndPdf';
import { exportRaportToDocx } from './utils/exportDocx';
import {
  downloadExcelTemplate,
  exportStudentsToExcel,
  importStudentsFromExcel,
} from './utils/excelStudents';

type ActiveTab = 'identitas' | 'penilaian' | 'sekolah' | 'kertas';

const STORAGE_KEY = 'siraport_paud_workspace_v1';
const CLEAN_LAYOUT_MIGRATION_KEY = 'siraport_clean_bg_v2';
const MARGIN_TEMPLATE_MIGRATION_KEY = 'siraport_margin_template_v3';

function normalizeWorkspace(state: AppWorkspaceState): AppWorkspaceState {
  const alreadyMigratedBg = localStorage.getItem(CLEAN_LAYOUT_MIGRATION_KEY) === '1';
  if (!alreadyMigratedBg) {
    localStorage.setItem(CLEAN_LAYOUT_MIGRATION_KEY, '1');
  }
  const alreadyMigratedMargin = localStorage.getItem(MARGIN_TEMPLATE_MIGRATION_KEY) === '1';
  if (!alreadyMigratedMargin) {
    localStorage.setItem(MARGIN_TEMPLATE_MIGRATION_KEY, '1');
  }
  return {
    ...state,
    pageSettings: {
      ...DEFAULT_PAGE_SETTINGS,
      ...state.pageSettings,
      paperSize: 'F4',
      margins: alreadyMigratedMargin
        ? state.pageSettings?.margins || DEFAULT_PAGE_SETTINGS.margins
        : DEFAULT_PAGE_SETTINGS.margins,
      showBorder: state.pageSettings?.showBorder ?? true,
      showDecorations: alreadyMigratedBg ? Boolean(state.pageSettings?.showDecorations) : false,
      fontPreset: state.pageSettings?.fontPreset ?? 'template',
      fontSizeDeltaPt: state.pageSettings?.fontSizeDeltaPt ?? DEFAULT_PAGE_SETTINGS.fontSizeDeltaPt,
      lineHeightScale: state.pageSettings?.lineHeightScale ?? DEFAULT_PAGE_SETTINGS.lineHeightScale,
      sectionSpacingScale:
        state.pageSettings?.sectionSpacingScale ?? DEFAULT_PAGE_SETTINGS.sectionSpacingScale,
      photoHeightMm: state.pageSettings?.photoHeightMm ?? DEFAULT_PAGE_SETTINGS.photoHeightMm,
      photoFitMode: state.pageSettings?.photoFitMode ?? DEFAULT_PAGE_SETTINGS.photoFitMode,
    },
  };
}

function getInitialWorkspace(): AppWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppWorkspaceState;
      if (parsed && Array.isArray(parsed.students) && parsed.students.length > 0) {
        return normalizeWorkspace(parsed);
      }
    }
  } catch {
    // Fallback to default sample
  }

  const sample = createSampleRaportData();
  return {
    school: DEFAULT_SCHOOL_PROFILE,
    pageSettings: DEFAULT_PAGE_SETTINGS,
    students: [sample],
    activeStudentId: sample.id,
  };
}

export default function App() {
  const [workspace, setWorkspace] = useState<AppWorkspaceState>(getInitialWorkspace);
  const [activeTab, setActiveTab] = useState<ActiveTab>('penilaian');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [zoom, setZoom] = useState<number>(0.68);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [exportingDocx, setExportingDocx] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [excelNotice, setExcelNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const excelImportInputRef = useRef<HTMLInputElement | null>(null);
  const serverHydratedRef = useRef(false);

  const activeStudent =
    workspace.students.find((s) => s.id === workspace.activeStudentId) || workspace.students[0];

  // Hydrate from server store if localStorage had no custom edits yet
  useEffect(() => {
    let active = true;
    fetch('/api/store')
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!active || !res?.exists || !res?.data) return;
        const localRaw = localStorage.getItem(STORAGE_KEY);
        if (!localRaw && Array.isArray(res.data.students) && res.data.students.length > 0) {
          setWorkspace(normalizeWorkspace(res.data));
        }
      })
      .catch(() => {
        // Ignore offline/read-only server store
      })
      .finally(() => {
        serverHydratedRef.current = true;
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage & debounce sync to Express server store
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore quota errors if very large photos added
    }

    if (!serverHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      fetch('/api/store', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(workspace),
      }).catch(() => {
        // Graceful ignore if server filesystem is ephemeral
      });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [workspace]);

  // Dynamic @page F4 size injection for native browser Print-to-PDF
  useEffect(() => {
    const dims = PAPER_DIMENSIONS_MM.F4;
    let styleEl = document.getElementById('dynamic-raport-page-rule') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-raport-page-rule';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { @page { size: ${dims.width}mm ${dims.height}mm; margin: 0; } }`;
  }, []);

  const updateActiveStudent = (updated: RaportStudentRecord) => {
    setWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === updated.id ? updated : s)),
    }));
  };

  const patchStudentById = (studentId: string, patch: Partial<RaportStudentRecord>) => {
    setWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s,
      ),
    }));
  };

  const handleAddStudent = () => {
    const nextStudent = createEmptyRaportData(workspace.students.length + 1);
    setWorkspace((prev) => ({
      ...prev,
      students: [...prev.students, nextStudent],
      activeStudentId: nextStudent.id,
    }));
    setActiveTab('identitas');
  };

  const handleDuplicateStudent = () => {
    const clone: RaportStudentRecord = {
      ...JSON.parse(JSON.stringify(activeStudent)),
      id: `siswa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
      identity: {
        ...activeStudent.identity,
        namaAnak: `${activeStudent.identity.namaAnak} (Salinan)`,
      },
    };
    setWorkspace((prev) => ({
      ...prev,
      students: [...prev.students, clone],
      activeStudentId: clone.id,
    }));
  };

  const handleDeleteStudent = () => {
    if (workspace.students.length <= 1) return;
    const remaining = workspace.students.filter((s) => s.id !== activeStudent.id);
    setWorkspace((prev) => ({
      ...prev,
      students: remaining,
      activeStudentId: remaining[0].id,
    }));
  };

  const handleExportPdf = async () => {
    setExportError(null);
    const elements = pageRefs.current.filter((el): el is HTMLDivElement => el !== null);
    if (elements.length === 0) return;

    setExportProgress({ current: 0, total: elements.length });
    try {
      const fileName = `RAPORT_${activeStudent.identity.namaPanggilan || activeStudent.identity.namaAnak}_${activeStudent.healthMeta.semester}`;
      await exportRaportToPdf(
        elements,
        'F4',
        fileName,
        (current, total) => setExportProgress({ current, total }),
      );
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat file PDF. Coba gunakan tombol Cetak sebagai alternatif.',
      );
    } finally {
      setExportProgress(null);
    }
  };

  const handleExportDocx = async () => {
    setExportError(null);
    setExportingDocx(true);
    try {
      const fileName = `RAPORT_${activeStudent.identity.namaPanggilan || activeStudent.identity.namaAnak}_${activeStudent.healthMeta.semester}`;
      await exportRaportToDocx(
        workspace.school,
        workspace.pageSettings,
        activeStudent,
        fileName,
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membuat file DOCX.',
      );
    } finally {
      setExportingDocx(false);
    }
  };

  const handleExportBackupJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadangan-raport-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackupJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppWorkspaceState;
        if (parsed && Array.isArray(parsed.students) && parsed.students.length > 0 && parsed.school) {
          setWorkspace(normalizeWorkspace(parsed));
        }
      } catch {
        setExportError('File cadangan JSON tidak valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadExcelTemplate = () => {
    setExportError(null);
    setExcelNotice(null);
    try {
      downloadExcelTemplate();
      setExcelNotice(
        'Template Excel lengkap (identitas siswa & seluruh deskripsi penilaian) berhasil diunduh. Isi mulai baris ke-2 lalu klik Impor.',
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal membuat template Excel.');
    }
  };

  const handleExportStudentsExcel = () => {
    setExportError(null);
    setExcelNotice(null);
    try {
      exportStudentsToExcel(workspace.students);
      setExcelNotice(
        `Berhasil mengekspor ${workspace.students.length} data siswa beserta seluruh deskripsi penilaian ke Excel.`,
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengekspor data siswa ke Excel.');
    }
  };

  const handleImportStudentsExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setExportError(null);
    setExcelNotice(null);
    setImportingExcel(true);
    try {
      const prevCount = workspace.students.length;
      const result = await importStudentsFromExcel(file, workspace.students);
      const firstNewStudent =
        result.addedCount > 0 ? result.students[prevCount] : result.students[0];

      setWorkspace((prev) => ({
        ...prev,
        students: result.students,
        activeStudentId: firstNewStudent?.id || prev.activeStudentId,
      }));

      const parts: string[] = [];
      if (result.addedCount > 0) parts.push(`${result.addedCount} siswa baru ditambahkan`);
      if (result.updatedCount > 0) parts.push(`${result.updatedCount} siswa diperbarui`);
      setExcelNotice(`Impor Excel selesai: ${parts.join(', ')}.`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membaca file Excel. Gunakan template dari aplikasi.',
      );
    } finally {
      setImportingExcel(false);
    }
  };

  const dims = PAPER_DIMENSIONS_MM.F4;
  const { margins } = workspace.pageSettings;

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'identitas', label: 'Identitas' },
    { id: 'penilaian', label: 'Penilaian & AI' },
    { id: 'sekolah', label: 'Sekolah' },
    { id: 'kertas', label: 'Kertas & Margin' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('penilaian');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          SiRaport PAUD
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobilePane('editor');
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-amber-800 border-amber-700'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={exportProgress !== null}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exportProgress ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="font-mono-tabular">
                  Menyusun {exportProgress.current}/{exportProgress.total}
                </span>
              </>
            ) : (
              <>
                <FileDown className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Mobile View Switcher */}
      <div className="no-print md:hidden flex border-b border-slate-200 bg-white px-4 py-2 gap-2">
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
            mobilePane === 'editor'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          Editor Raport
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
            mobilePane === 'preview'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          Pratinjau (F4)
        </button>
      </div>

      {/* Main Split Studio */}
      <div className="flex-1 flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)] print:block print:h-auto">
        {/* Left Control & Form Deck */}
        <aside
          className={`no-print w-full lg:w-[470px] xl:w-[500px] shrink-0 bg-white border-r border-slate-200 flex flex-col lg:h-full ${
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Student Selector & Backup Toolbar */}
          <div className="p-4 border-b border-slate-200 space-y-3 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <select
                aria-label="Pilih Peserta Didik"
                className="flex-1 min-w-0 px-3 py-1.5 text-sm font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/30"
                value={activeStudent.id}
                onChange={(e) =>
                  setWorkspace((prev) => ({ ...prev, activeStudentId: e.target.value }))
                }
              >
                {workspace.students.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    {idx + 1}. {s.identity.namaAnak || s.identity.namaPanggilan}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAddStudent}
                title="Tambah Siswa Baru"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Siswa</span>
              </button>

              <button
                type="button"
                onClick={handleDuplicateStudent}
                title="Duplikasi Data Siswa"
                className="p-1.5 bg-white border border-slate-300 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>

              {workspace.students.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteStudent}
                  title="Hapus Siswa Ini"
                  className="p-1.5 bg-white border border-slate-300 rounded-md text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Mobile Tab Bar & Backup Actions */}
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex md:hidden items-center gap-1 overflow-x-auto">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`px-2 py-1 rounded text-xs font-medium whitespace-nowrap ${
                      activeTab === item.id
                        ? 'bg-amber-700 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="hidden md:inline font-mono-tabular">
                {workspace.students.length} siswa tersimpan
              </span>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportBackupJson}
                  className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Cadangkan</span>
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  <span>Pulihkan</span>
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportBackupJson}
                />
              </div>
            </div>

            {/* Bulk Excel Data & Deskripsi Raport Toolbar */}
            <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Data &amp; Nilai Excel</span>
              </span>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={handleDownloadExcelTemplate}
                  title="Unduh template Excel lengkap (identitas siswa + semua kolom deskripsi penilaian)"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3" />
                  <span>Template</span>
                </button>
                <button
                  type="button"
                  disabled={importingExcel}
                  onClick={() => excelImportInputRef.current?.click()}
                  title="Impor identitas siswa dan deskripsi penilaian raport dari file Excel"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {importingExcel ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Upload className="w-3 h-3" />
                  )}
                  <span>Impor</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportStudentsExcel}
                  title="Ekspor seluruh data siswa beserta deskripsi penilaian raport ke Excel"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-emerald-300 rounded text-emerald-800 hover:bg-emerald-50 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  <span>Ekspor</span>
                </button>
                <input
                  ref={excelImportInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  className="hidden"
                  onChange={handleImportStudentsExcel}
                />
              </div>
            </div>
          </div>

          {excelNotice && (
            <div className="mx-4 mt-3 px-2.5 py-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md flex items-start justify-between gap-2">
              <span>{excelNotice}</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setExcelNotice(null)}
                className="text-emerald-700 hover:text-emerald-950 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {exportError && (
            <div className="mx-4 mt-3 px-2.5 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md flex items-start justify-between gap-2">
              <span>{exportError}</span>
              <button
                type="button"
                aria-label="Tutup pesan kesalahan"
                onClick={() => setExportError(null)}
                className="text-red-600 hover:text-red-900 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Scrollable Form Body */}
          <div className="flex-1 overflow-y-auto p-5">
            {(activeTab === 'identitas' || activeTab === 'penilaian') && (
              <StudentFormEditor
                mode={activeTab}
                student={activeStudent}
                onChange={updateActiveStudent}
                onPatchStudent={patchStudentById}
              />
            )}
            {(activeTab === 'sekolah' || activeTab === 'kertas') && (
              <PaperAndSchoolPanel
                mode={activeTab}
                school={workspace.school}
                pageSettings={workspace.pageSettings}
                onSchoolChange={(nextSchool) =>
                  setWorkspace((prev) => ({ ...prev, school: nextSchool }))
                }
                onPageSettingsChange={(nextSettings) =>
                  setWorkspace((prev) => ({
                    ...prev,
                    pageSettings: { ...nextSettings, paperSize: 'F4' },
                  }))
                }
              />
            )}
          </div>
        </aside>

        {/* Right Live WYSIWYG Preview Stage */}
        <main
          className={`flex-1 flex flex-col bg-[#E8EDF2] lg:h-full overflow-hidden print:block print:overflow-visible print:bg-white ${
            mobilePane === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Preview Toolbar */}
          <div className="no-print h-11 px-5 bg-white/90 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
              <span className="font-semibold text-slate-800">F4</span>
              <span className="font-mono-tabular">
                {dims.width}×{dims.height} mm
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Margin {margins.top}/{margins.right}/{margins.bottom}/{margins.left} mm
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">5 Halaman</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center border border-slate-200 rounded-md bg-white">
                <button
                  type="button"
                  aria-label="Perkecil pratinjau"
                  onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.08).toFixed(2))))}
                  className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-mono-tabular text-slate-700">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="Perbesar pratinjau"
                  onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.08).toFixed(2))))}
                  className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={exportingDocx}
                onClick={handleExportDocx}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                {exportingDocx ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-blue-700" />
                )}
                <span>Export DOCX</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </button>
            </div>
          </div>

          {/* Scrollable Pages Area */}
          <div className="flex-1 overflow-auto px-4 sm:px-8 py-4 print:p-0 print:overflow-visible">
            <RaportPreview
              school={workspace.school}
              pageSettings={workspace.pageSettings}
              student={activeStudent}
              zoom={zoom}
              pageRefs={pageRefs}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
