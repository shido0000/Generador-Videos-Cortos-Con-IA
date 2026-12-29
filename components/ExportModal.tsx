'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  Image as ImageIcon,
  Loader2,
  Volume2,
  X,
} from 'lucide-react';
import {
  VideoExportResult,
  exportContactSheetPng,
  exportMasterWav,
  exportMetaJson,
  renderAndRecordVideo,
  triggerDownload,
} from '@/lib/exporter';
import { FPS, VideoProject, computeTimings } from '@/lib/types';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: VideoProject;
}

export default function ExportModal({
  open,
  onClose,
  project,
}: ExportModalProps) {
  const [resolution, setResolution] = useState<'1080' | '720'>('1080');
  const [includeSfx, setIncludeSfx] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{
    frame: number;
    totalFrames: number;
    sceneIndex: number;
    percent: number;
    elapsedSec: number;
  } | null>(null);
  const [result, setResult] = useState<VideoExportResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { totalSec, totalFrames } = useMemo(
    () => computeTimings(project.scenes, project.fps || FPS),
    [project.scenes, project.fps]
  );

  const voicedCount = useMemo(
    () => project.scenes.filter((s) => Boolean(s.audioBase64)).length,
    [project.scenes]
  );

  const handleClose = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setProgress(null);
    setResult(null);
    setError(null);
    setIsExporting(false);
    onClose();
  };

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!open) return null;

  const handleStartExport = async () => {
    setError(null);
    setResult(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setIsExporting(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const w = resolution === '1080' ? 1080 : 720;
      const h = resolution === '1080' ? 1920 : 1280;
      const res = await renderAndRecordVideo(project, {
        width: w,
        height: h,
        includeSfx,
        signal: controller.signal,
        onProgress: (info) => setProgress(info),
      });
      setResult(res);
      setPreviewUrl(URL.createObjectURL(res.blob));
      triggerDownload(res.blob, res.filename);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Exportación cancelada.');
      } else {
        setError(
          err instanceof Error ? err.message : 'No se pudo exportar el video.'
        );
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-title"
    >
      <div className="bg-white border border-[#E4E7EC] rounded-2xl w-full max-w-[540px] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F1F5F9]">
          <div>
            <h2
              id="export-title"
              className="font-display text-lg font-semibold text-[#111827]"
            >
              Exportar video
            </h2>
            <p className="text-xs text-[#6B7280] font-mono tabular-nums mt-0.5">
              {totalSec.toFixed(1)} s · {totalFrames} cuadros · Voz {voicedCount}/
              {project.scenes.length}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          {!result && !isExporting && (
            <>
              <div>
                <span className="block text-xs font-medium text-[#374151] mb-2">
                  Resolución de salida (9:16 vertical)
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setResolution('1080')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      resolution === '1080'
                        ? 'border-[#3704B2] bg-[#F5F3FF]'
                        : 'border-[#E4E7EC] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#111827] font-mono tabular-nums">
                      1080 × 1920
                    </div>
                    <div className="text-xs text-[#6B7280] mt-0.5">
                      Full HD (TikTok, Reels, Shorts)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResolution('720')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      resolution === '720'
                        ? 'border-[#3704B2] bg-[#F5F3FF]'
                        : 'border-[#E4E7EC] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#111827] font-mono tabular-nums">
                      720 × 1280
                    </div>
                    <div className="text-xs text-[#6B7280] mt-0.5">
                      Archivo más ligero
                    </div>
                  </button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-2 text-sm text-[#374151] cursor-pointer">
                <span>Añadir sonido suave en las transiciones</span>
                <input
                  type="checkbox"
                  checked={includeSfx}
                  onChange={(e) => setIncludeSfx(e.target.checked)}
                  className="w-4 h-4 accent-[#3704B2] rounded cursor-pointer"
                />
              </label>

              {voicedCount === 0 && (
                <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                  Aún no has generado la voz para este proyecto. El video se
                  exportará con la animación y subtítulos (puedes pulsar
                  «Generar voz» antes si quieres incluir narración).
                </p>
              )}

              <p className="text-xs text-[#6B7280] leading-relaxed">
                El render se graba en tiempo real directamente en tu navegador
                (~{Math.ceil(totalSec)} s) y se descarga automáticamente al
                terminar.
              </p>
            </>
          )}

          {isExporting && (
            <div className="flex flex-col gap-3 py-2">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 font-medium text-[#111827]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#3704B2]" />
                  Renderizando escena {(progress?.sceneIndex ?? 0) + 1} de{' '}
                  {project.scenes.length}
                </span>
                <span className="font-mono text-xs text-[#4B5563] tabular-nums">
                  {progress?.percent ?? 0}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                <div
                  className="h-full bg-[#3704B2] transition-all duration-150"
                  style={{ width: `${progress?.percent ?? 0}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#6B7280] font-mono tabular-nums">
                <span>
                  Cuadro {progress?.frame ?? 0} / {progress?.totalFrames ?? totalFrames}
                </span>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="text-[#DC2626] hover:underline font-sans cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {result && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl px-3.5 py-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Video listo: {result.filename} (
                  {(result.blob.size / (1024 * 1024)).toFixed(1)} MB)
                </span>
              </div>

              {previewUrl && (
                <video
                  src={previewUrl}
                  controls
                  className="w-full max-h-[260px] rounded-xl bg-[#140A30] mx-auto"
                />
              )}

              <button
                type="button"
                onClick={() => triggerDownload(result.blob, result.filename)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#3704B2] text-white text-sm font-medium hover:bg-[#2C038F] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Descargar de nuevo</span>
              </button>
            </div>
          )}

          {error && (
            <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {/* Extra Assets matching Python Pipeline */}
          <div className="pt-4 border-t border-[#F1F5F9]">
            <span className="block text-xs text-[#6B7280] mb-2">
              Archivos auxiliares
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => exportContactSheetPng(project)}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border border-[#E4E7EC] text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>sheet.png</span>
              </button>
              <button
                type="button"
                onClick={() => exportMasterWav(project, includeSfx)}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border border-[#E4E7EC] text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>a.wav</span>
              </button>
              <button
                type="button"
                onClick={() => exportMetaJson(project)}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border border-[#E4E7EC] text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>meta.json</span>
              </button>
            </div>
          </div>

          {!isExporting && !result && (
            <button
              type="button"
              onClick={handleStartExport}
              className="w-full py-2.5 px-4 rounded-xl bg-[#3704B2] text-white text-sm font-medium hover:bg-[#2C038F] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Generar y descargar video</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
