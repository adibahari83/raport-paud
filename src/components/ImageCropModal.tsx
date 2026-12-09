import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Crop,
  Maximize2,
  Move,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export type CropAspectKey = '4:3' | '3:2' | '1:1' | '3:4';

interface AspectPresetConfig {
  key: CropAspectKey;
  label: string;
  outW: number;
  outH: number;
}

const ASPECT_PRESETS: Record<CropAspectKey, AspectPresetConfig> = {
  '4:3': { key: '4:3', label: '4:3 (Slot Raport)', outW: 800, outH: 600 },
  '3:2': { key: '3:2', label: '3:2 (Lanskap)', outW: 840, outH: 560 },
  '1:1': { key: '1:1', label: '1:1 (Persegi)', outW: 640, outH: 640 },
  '3:4': { key: '3:4', label: '3:4 (Pas Foto)', outW: 480, outH: 640 },
};

interface ImageCropModalProps {
  imageSrc: string;
  title?: string;
  subtitle?: string;
  defaultAspect?: CropAspectKey;
  allowAspectSwitch?: boolean;
  initialFitMode?: 'cover' | 'contain';
  circleGuide?: boolean;
  maxOutputChars?: number;
  confirmLabel?: string;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  title = 'Sesuaikan & Crop Foto',
  subtitle = 'Seret foto untuk menggeser posisi, lalu gunakan zoom untuk memperbesar atau memperkecil.',
  defaultAspect = '4:3',
  allowAspectSwitch = true,
  initialFitMode = 'cover',
  circleGuide = false,
  maxOutputChars = 320_000,
  confirmLabel = 'Simpan Crop',
  secondaryActionLabel,
  onSecondaryAction,
  onCancel,
  onConfirm,
}) => {
  const [aspectKey, setAspectKey] = useState<CropAspectKey>(defaultAspect);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [panNorm, setPanNorm] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  const preset = ASPECT_PRESETS[aspectKey];

  // Compute preview viewport dimensions that fit neatly inside the modal
  const frameSize = useMemo(() => {
    const maxW = 340;
    const maxH = 270;
    const ratio = preset.outW / preset.outH;
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    return { w: Math.round(w), h: Math.round(h) };
  }, [preset.outW, preset.outH]);

  // Compute contain vs cover ratio for the loaded natural image
  const scaleMetrics = useMemo(() => {
    if (!naturalSize) {
      return { containZoom: 0.6, minZoom: 0.4, maxZoom: 4.0, coverScaleOut: 1 };
    }
    const coverScaleOut = Math.max(preset.outW / naturalSize.w, preset.outH / naturalSize.h);
    const containScaleOut = Math.min(preset.outW / naturalSize.w, preset.outH / naturalSize.h);
    const containZoom = Math.min(1, Math.max(0.25, containScaleOut / coverScaleOut));
    const minZoom = Math.min(0.45, Number((containZoom * 0.85).toFixed(2)));
    return {
      containZoom,
      minZoom,
      maxZoom: 4.0,
      coverScaleOut,
    };
  }, [naturalSize, preset.outW, preset.outH]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, targetZoom: number): { x: number; y: number } => {
      if (!naturalSize) return { x: 0, y: 0 };
      const drawWOut = naturalSize.w * scaleMetrics.coverScaleOut * targetZoom;
      const drawHOut = naturalSize.h * scaleMetrics.coverScaleOut * targetZoom;
      const maxPanX =
        drawWOut > preset.outW
          ? (drawWOut - preset.outW) / (2 * preset.outW)
          : Math.max(0.25, (preset.outW - drawWOut) / (2 * preset.outW));
      const maxPanY =
        drawHOut > preset.outH
          ? (drawHOut - preset.outH) / (2 * preset.outH)
          : Math.max(0.25, (preset.outH - drawHOut) / (2 * preset.outH));
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, nextX)),
        y: Math.max(-maxPanY, Math.min(maxPanY, nextY)),
      };
    },
    [naturalSize, preset.outH, preset.outW, scaleMetrics.coverScaleOut],
  );

  // Reset position & initial zoom whenever imageSrc changes or image loads
  useEffect(() => {
    setNaturalSize(null);
    setLoadError(null);
    setZoom(1);
    setPanNorm({ x: 0, y: 0 });
  }, [imageSrc]);

  const handleImageLoaded = (img: HTMLImageElement) => {
    const w = Math.max(1, img.naturalWidth || img.width);
    const h = Math.max(1, img.naturalHeight || img.height);
    imgRef.current = img;
    setNaturalSize({ w, h });
    setLoadError(null);

    if (initialFitMode === 'contain') {
      const coverScaleOut = Math.max(preset.outW / w, preset.outH / h);
      const containScaleOut = Math.min(preset.outW / w, preset.outH / h);
      const fitZoom = Math.min(1, Math.max(0.25, containScaleOut / coverScaleOut));
      setZoom(Number(fitZoom.toFixed(2)));
    } else {
      setZoom(1);
    }
    setPanNorm({ x: 0, y: 0 });
  };

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = Math.max(
        scaleMetrics.minZoom,
        Math.min(scaleMetrics.maxZoom, Number(nextZoomRaw.toFixed(2))),
      );
      setZoom(nextZoom);
      setPanNorm((prev) => clampPan(prev.x, prev.y, nextZoom));
    },
    [clampPan, scaleMetrics.maxZoom, scaleMetrics.minZoom],
  );

  const handleAspectChange = (nextKey: CropAspectKey) => {
    setAspectKey(nextKey);
    setPanNorm({ x: 0, y: 0 });
    if (initialFitMode === 'contain' && naturalSize) {
      const nextPreset = ASPECT_PRESETS[nextKey];
      const coverScaleOut = Math.max(
        nextPreset.outW / naturalSize.w,
        nextPreset.outH / naturalSize.h,
      );
      const containScaleOut = Math.min(
        nextPreset.outW / naturalSize.w,
        nextPreset.outH / naturalSize.h,
      );
      const nextContainZoom = Math.min(1, Math.max(0.25, containScaleOut / coverScaleOut));
      setZoom(Number(nextContainZoom.toFixed(2)));
    } else {
      setZoom(1);
    }
  };

  const handleNudge = (dxNorm: number, dyNorm: number) => {
    setPanNorm((prev) => clampPan(prev.x + dxNorm, prev.y + dyNorm, zoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: panNorm.x,
      startPanY: panNorm.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextX = drag.startPanX + dx / frameSize.w;
    const nextY = drag.startPanY + dy / frameSize.h;
    setPanNorm(clampPan(nextX, nextY, zoom));
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
      setIsDragging(false);
    }
  };

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!naturalSize) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      applyZoom(zoom + delta);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applyZoom, naturalSize, zoom]);

  const handleConfirmCrop = () => {
    const img = imgRef.current;
    if (!img || !naturalSize) return;

    const canvas = document.createElement('canvas');
    canvas.width = preset.outW;
    canvas.height = preset.outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, preset.outW, preset.outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const drawWOut = naturalSize.w * scaleMetrics.coverScaleOut * zoom;
    const drawHOut = naturalSize.h * scaleMetrics.coverScaleOut * zoom;
    const drawXOut = (preset.outW - drawWOut) / 2 + panNorm.x * preset.outW;
    const drawYOut = (preset.outH - drawHOut) / 2 + panNorm.y * preset.outH;

    ctx.drawImage(img, drawXOut, drawYOut, drawWOut, drawHOut);

    const qualities = [0.9, 0.84, 0.76, 0.68];
    let dataUrl = canvas.toDataURL('image/jpeg', qualities[0]);
    for (let i = 1; i < qualities.length && dataUrl.length > maxOutputChars; i++) {
      dataUrl = canvas.toDataURL('image/jpeg', qualities[i]);
    }

    onConfirm(dataUrl);
  };

  // Exact preview transform matching output canvas math
  const previewDraw = useMemo(() => {
    if (!naturalSize) return null;
    const k = frameSize.w / preset.outW;
    const drawW = naturalSize.w * scaleMetrics.coverScaleOut * zoom * k;
    const drawH = naturalSize.h * scaleMetrics.coverScaleOut * zoom * k;
    const drawX = (frameSize.w - drawW) / 2 + panNorm.x * frameSize.w;
    const drawY = (frameSize.h - drawH) / 2 + panNorm.y * frameSize.h;
    return { drawW, drawH, drawX, drawY };
  }, [frameSize.h, frameSize.w, naturalSize, panNorm.x, panNorm.y, preset.outW, scaleMetrics.coverScaleOut, zoom]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-100 text-amber-800 shrink-0 mt-0.5">
              <Crop className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-600 leading-snug mt-0.5">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup crop foto"
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto">
          {allowAspectSwitch && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(['4:3', '3:2', '1:1', '3:4'] as CropAspectKey[]).map((key) => {
                const active = aspectKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleAspectChange(key)}
                    className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {ASPECT_PRESETS[key].label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Interactive Crop Frame */}
          <div className="flex flex-col items-center justify-center bg-slate-100 border border-slate-200 rounded-lg p-3">
            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              style={{
                width: `${frameSize.w}px`,
                height: `${frameSize.h}px`,
              }}
              className={`relative overflow-hidden bg-white border-2 border-amber-600 shadow-inner touch-none select-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <img
                src={imageSrc}
                alt="Pratinjau crop"
                draggable={false}
                crossOrigin={imageSrc.startsWith('http') ? 'anonymous' : undefined}
                onLoad={(e) => handleImageLoaded(e.currentTarget)}
                onError={() => setLoadError('Gambar tidak dapat dimuat untuk di-crop.')}
                className={previewDraw ? 'pointer-events-none max-w-none' : 'opacity-0'}
                style={
                  previewDraw
                    ? {
                        position: 'absolute',
                        left: `${previewDraw.drawX}px`,
                        top: `${previewDraw.drawY}px`,
                        width: `${previewDraw.drawW}px`,
                        height: `${previewDraw.drawH}px`,
                      }
                    : undefined
                }
              />

              {/* Subtle rule-of-thirds overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
              >
                <div className="border-r border-b border-white/40" />
                <div className="border-r border-b border-white/40" />
                <div className="border-b border-white/40" />
                <div className="border-r border-b border-white/40" />
                <div className="border-r border-b border-white/40" />
                <div className="border-b border-white/40" />
                <div className="border-r border-white/40" />
                <div className="border-r border-white/40" />
                <div />
              </div>

              {circleGuide && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1 rounded-full border border-dashed border-amber-500/80"
                />
              )}
            </div>

            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
              <Move className="w-3 h-3" />
              <span>Geser langsung pada foto atau gunakan tombol arah di bawah</span>
            </div>
          </div>

          {loadError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
              {loadError}
            </p>
          )}

          {/* Zoom Slider & Quick Fit Controls */}
          <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Perkecil foto (Zoom out)"
                onClick={() => applyZoom(zoom - 0.12)}
                className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>

              <input
                type="range"
                aria-label="Zoom foto"
                min={scaleMetrics.minZoom}
                max={scaleMetrics.maxZoom}
                step={0.02}
                value={zoom}
                onChange={(e) => applyZoom(Number(e.target.value))}
                className="flex-1 accent-amber-700 cursor-pointer"
              />

              <button
                type="button"
                aria-label="Perbesar foto (Zoom in)"
                onClick={() => applyZoom(zoom + 0.12)}
                className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <span className="w-11 text-right text-xs font-mono-tabular font-semibold text-slate-700 shrink-0">
                {Math.round(zoom * 100)}%
              </span>
            </div>

            {/* Position Nudges & Reset / Fit All */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Geser foto ke kiri"
                  onClick={() => handleNudge(-0.05, 0)}
                  className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Geser foto ke atas"
                  onClick={() => handleNudge(0, -0.05)}
                  className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Geser foto ke bawah"
                  onClick={() => handleNudge(0, 0.05)}
                  className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Geser foto ke kanan"
                  onClick={() => handleNudge(0.05, 0)}
                  className="p-1.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoom(Number(scaleMetrics.containZoom.toFixed(2)));
                    setPanNorm({ x: 0, y: 0 });
                  }}
                  title="Perkecil agar seluruh foto masuk ke bingkai tanpa terpotong"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Muat Utuh</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPanNorm({ x: 0, y: 0 });
                  }}
                  title="Kembalikan zoom 100% dan posisi tengah"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            Batal
          </button>
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              {secondaryActionLabel}
            </button>
          )}
          <button
            type="button"
            disabled={!naturalSize || Boolean(loadError)}
            onClick={handleConfirmCrop}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
