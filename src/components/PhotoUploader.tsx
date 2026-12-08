import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { resizeImagePreserveAspect } from '../utils/mediaAndPdf';

interface PhotoUploaderProps {
  photos: string[];
  maxPhotos?: number;
  label: string;
  onChange: (nextPhotos: string[]) => void;
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({
  photos,
  maxPhotos = 3,
  label,
  onChange,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setProcessing(true);

    try {
      const remaining = Math.max(0, maxPhotos - photos.length);
      const selected = Array.from(files).slice(0, remaining);
      const resized: string[] = [];
      for (const file of selected) {
        const dataUrl = await resizeImagePreserveAspect(file, 960, 0.88);
        resized.push(dataUrl);
      }
      if (resized.length > 0) {
        onChange([...photos, ...resized]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const removeAt = (idx: number) => {
    onChange(photos.filter((_, i) => i !== idx));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        <span className="text-xs text-slate-500 font-mono-tabular">
          {photos.length}/{maxPhotos} foto
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {photos.map((src, idx) => (
          <div
            key={idx}
            className="relative group h-20 border border-slate-200 rounded-md overflow-hidden bg-slate-50"
          >
            <img
              src={src}
              alt={`Foto ${idx + 1}`}
              className="w-full h-full object-contain bg-white"
              referrerPolicy="no-referrer"
            />
            <button
              type="button"
              onClick={() => removeAt(idx)}
              title="Hapus foto"
              className="absolute top-1 right-1 p-1 rounded bg-slate-900/75 text-white opacity-90 hover:bg-red-600 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {photos.length < maxPhotos && (
          <button
            type="button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
            className="h-20 border border-dashed border-slate-300 rounded-md flex flex-col items-center justify-center gap-1 text-slate-500 hover:border-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4" />
            <span className="text-[11px] font-medium">
              {processing ? 'Memuat...' : 'Tambah Foto'}
            </span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={maxPhotos > 1}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
};
