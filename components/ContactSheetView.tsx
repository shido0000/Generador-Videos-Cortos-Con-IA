'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileJson,
  Image as ImageIcon,
  Loader2,
  Mic,
  Volume2,
} from 'lucide-react';
import {
  exportContactSheetPng,
  exportMasterWav,
  exportMetaJson,
} from '@/lib/exporter';
import { FPS, VideoProject, computeTimings } from '@/lib/types';
import { loadFeatheredLogo, renderProjectFrame } from '@/lib/vector-engine';

interface ContactSheetViewProps {
  project: VideoProject;
  onJumpToScene: (index: number) => void;
  onRegenerateVoice: (index: number) => void;
  regeneratingIndex: number | null;
}

function SceneThumb({
  project,
  targetFrame,
  logoImg,
}: {
  project: VideoProject;
  targetFrame: number;
  logoImg: HTMLImageElement | null;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!ctx) return;
    renderProjectFrame(ctx, project, targetFrame, {
      width: 270,
      height: 480,
      logoImage: logoImg,
    });
  }, [project, targetFrame, logoImg]);

  return (
    <canvas
      ref={ref}
      width={270}
      height={480}
      className="w-full aspect-[9/16] block bg-[#140A30]"
    />
  );
}

export default function ContactSheetView({
  project,
  onJumpToScene,
  onRegenerateVoice,
  regeneratingIndex,
}: ContactSheetViewProps) {
  const [logoState, setLogoState] = useState<{
    src: string;
    img: HTMLImageElement;
  } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const logoImg =
    logoState && logoState.src === project.outroLogoDataUrl
      ? logoState.img
      : null;

  useEffect(() => {
    let active = true;
    const src = project.outroLogoDataUrl;
    if (!src) return;
    loadFeatheredLogo(src)
      .then((img) => {
        if (active) setLogoState({ src, img });
      })
      .catch(() => {
        if (active) setLogoState(null);
      });
    return () => {
      active = false;
    };
  }, [project.outroLogoDataUrl]);

  const { timings, totalSec, totalFrames } = useMemo(
    () => computeTimings(project.scenes, project.fps || FPS),
    [project.scenes, project.fps]
  );

  const handleSheet = async () => {
    setBusyAction('sheet');
    try {
      await exportContactSheetPng(project);
    } finally {
      setBusyAction(null);
    }
  };

  const handleWav = async () => {
    setBusyAction('wav');
    try {
      await exportMasterWav(project, true);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section className="max-w-[1380px] mx-auto w-full px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827]">
            Hoja de escenas
          </h1>
          <p className="text-sm text-[#6B7280] mt-1 font-mono tabular-nums">
            {project.scenes.length} escenas · {totalSec.toFixed(1)} s ·{' '}
            {totalFrames} cuadros a {project.fps || FPS} fps
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSheet}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D0D5DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {busyAction === 'sheet' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5" />
            )}
            <span>Descargar sheet.png</span>
          </button>

          <button
            type="button"
            onClick={handleWav}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D0D5DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {busyAction === 'wav' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span>Descargar a.wav</span>
          </button>

          <button
            type="button"
            onClick={() => exportMetaJson(project)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D0D5DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Descargar meta.json</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {project.scenes.map((scene, idx) => {
          const t = timings[idx];
          const targetFrame = Math.floor(t.startFrame + t.frames * 0.72);
          const isRegen = regeneratingIndex === idx;
          return (
            <article
              key={scene.id}
              className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden flex flex-col group"
            >
              <button
                type="button"
                onClick={() => onJumpToScene(idx)}
                className="relative overflow-hidden cursor-pointer block w-full text-left"
              >
                <SceneThumb
                  project={project}
                  targetFrame={targetFrame}
                  logoImg={logoImg}
                />
                <span className="sr-only">Editar escena {idx + 1}</span>
              </button>

              <div className="p-3 flex flex-col gap-2 flex-1">
                <div className="flex items-center justify-between text-[11px] text-[#6B7280] font-mono tabular-nums">
                  <span>
                    {String(idx + 1).padStart(2, '0')} · {t.durationSec.toFixed(1)}s
                  </span>
                  <span>{scene.hasAudio ? 'Con voz' : 'Sin voz'}</span>
                </div>
                <p className="text-xs text-[#1F2937] leading-snug line-clamp-2 flex-1">
                  {scene.text}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[#F1F5F9]">
                  <button
                    type="button"
                    onClick={() => onJumpToScene(idx)}
                    className="text-xs font-medium text-[#3704B2] hover:underline cursor-pointer"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={isRegen}
                    onClick={() => onRegenerateVoice(idx)}
                    className="inline-flex items-center gap-1 text-xs text-[#4B5563] hover:text-[#111827] disabled:opacity-50 cursor-pointer"
                  >
                    {isRegen ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Mic className="w-3 h-3" />
                    )}
                    <span>Voz</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 text-xs text-[#6B7280] bg-white border border-[#E4E7EC] rounded-xl px-4 py-3">
        <span>
          Los archivos <code className="font-mono text-[#111827]">a.wav</code> y{' '}
          <code className="font-mono text-[#111827]">meta.json</code> son
          directamente compatibles con tus scripts de Python locales.
        </span>
        <Download className="w-4 h-4 shrink-0 text-[#9CA3AF]" />
      </div>
    </section>
  );
}
