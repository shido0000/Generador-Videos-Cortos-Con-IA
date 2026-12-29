'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Mic,
  Loader2,
} from 'lucide-react';
import { buildMasterAudioBuffer, getAudioContext } from '@/lib/audio';
import { FPS, VideoProject, computeTimings } from '@/lib/types';
import { loadFeatheredLogo, renderProjectFrame } from '@/lib/vector-engine';

interface VideoCanvasPlayerProps {
  project: VideoProject;
  currentFrame: number;
  onFrameChange: (frame: number) => void;
  selectedSceneIndex: number;
  onSelectScene: (index: number) => void;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
  onGenerateAllVoices?: () => void;
  isGeneratingVoices?: boolean;
  voiceProgress?: { done: number; total: number } | null;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export default function VideoCanvasPlayer({
  project,
  currentFrame,
  onFrameChange,
  selectedSceneIndex,
  onSelectScene,
  isPlaying,
  onPlayingChange,
  onGenerateAllVoices,
  isGeneratingVoices = false,
  voiceProgress,
}: VideoCanvasPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [muted, setMuted] = useState(false);
  const [logoState, setLogoState] = useState<{
    src: string;
    img: HTMLImageElement;
  } | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const masterBufferRef = useRef<AudioBuffer | null>(null);
  const playStartWallRef = useRef<number>(0);
  const playStartFrameRef = useRef<number>(0);
  const currentFrameRef = useRef<number>(currentFrame);
  const fontsReadyRef = useRef(false);

  const logoImg =
    logoState && logoState.src === project.outroLogoDataUrl
      ? logoState.img
      : null;

  useEffect(() => {
    currentFrameRef.current = currentFrame;
  }, [currentFrame]);

  const fps = project.fps || FPS;
  const { timings, totalFrames, totalSec } = useMemo(
    () => computeTimings(project.scenes, fps),
    [project.scenes, fps]
  );

  const audioCount = useMemo(
    () => project.scenes.filter((s) => Boolean(s.audioBase64)).length,
    [project.scenes]
  );
  const allHaveAudio =
    project.scenes.length > 0 && audioCount === project.scenes.length;

  // Audio signature string for stable memo/effect dependency
  const audioKey = useMemo(
    () =>
      project.scenes
        .map((s) => `${s.id}:${s.frames}:${s.audioBase64?.length ?? 0}`)
        .join('|'),
    [project.scenes]
  );

  // Load feathered outro logo image when changed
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

  // Build master audio buffer whenever scenes/audio change
  useEffect(() => {
    let cancelled = false;
    buildMasterAudioBuffer(project.scenes, { fps, includeSfx: true })
      .then(({ buffer, hasAnyVoice }) => {
        if (!cancelled) {
          masterBufferRef.current = hasAnyVoice ? buffer : null;
        }
      })
      .catch(() => {
        if (!cancelled) masterBufferRef.current = null;
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioKey, fps]);

  // Ensure webfonts (Poppins) are loaded before painting subtitles
  useEffect(() => {
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(() => {
        fontsReadyRef.current = true;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          renderProjectFrame(ctx, project, currentFrameRef.current, {
            width: 540,
            height: 960,
            logoImage: logoImg,
          });
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Paint frame whenever paused or dependencies change
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    renderProjectFrame(ctx, project, currentFrame, {
      width: 540,
      height: 960,
      logoImage: logoImg,
    });
  }, [project, currentFrame, logoImg]);

  // Stop audio helper
  const stopAudio = () => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {
        // already stopped
      }
      audioSourceRef.current.disconnect();
      audioSourceRef.current = null;
    }
  };

  // Toggle mute live
  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = muted ? 0 : 1;
    }
  }, [muted]);

  // Real-time playback loop
  useEffect(() => {
    if (!isPlaying) {
      stopAudio();
      return;
    }

    const startFrame =
      currentFrameRef.current >= totalFrames - 2 ? 0 : currentFrameRef.current;
    if (startFrame === 0 && currentFrameRef.current !== 0) {
      onFrameChange(0);
    }

    playStartFrameRef.current = startFrame;
    playStartWallRef.current = performance.now();

    // Start synchronized audio if available
    if (masterBufferRef.current) {
      try {
        const ctx = getAudioContext();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => undefined);
        }
        stopAudio();
        const src = ctx.createBufferSource();
        src.buffer = masterBufferRef.current;
        const gain = ctx.createGain();
        gain.gain.value = muted ? 0 : 1;
        src.connect(gain);
        gain.connect(ctx.destination);
        const offsetSec = Math.min(
          masterBufferRef.current.duration - 0.05,
          startFrame / fps
        );
        if (offsetSec >= 0) {
          src.start(0, offsetSec);
        }
        audioSourceRef.current = src;
        gainRef.current = gain;
      } catch {
        // Continue silent playback if audio blocked
      }
    }

    let rafId = 0;
    const step = () => {
      const elapsedSec = (performance.now() - playStartWallRef.current) / 1000;
      const nextFrame = Math.floor(playStartFrameRef.current + elapsedSec * fps);

      if (nextFrame >= totalFrames - 1) {
        onFrameChange(totalFrames - 1);
        stopAudio();
        onPlayingChange(false);
        return;
      }

      onFrameChange(nextFrame);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderProjectFrame(ctx, project, nextFrame, {
          width: 540,
          height: 960,
          logoImage: logoImg,
        });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, totalFrames, fps, logoImg]);

  const handleRestart = () => {
    onPlayingChange(false);
    onFrameChange(0);
    onSelectScene(0);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const frame = Number(e.target.value);
    if (isPlaying) onPlayingChange(false);
    onFrameChange(frame);
    const idx = timings.findIndex(
      (t) => frame >= t.startFrame && frame < t.endFrame
    );
    if (idx >= 0 && idx !== selectedSceneIndex) {
      onSelectScene(idx);
    }
  };

  const activeTiming = timings[selectedSceneIndex] ?? timings[0];

  return (
    <div className="flex flex-col items-center w-full h-full">
      {/* Vertical 9:16 Monitor Frame */}
      <div className="relative w-full max-w-[360px] xl:max-w-[390px] aspect-[9/16] rounded-2xl overflow-hidden bg-[#140A30] shadow-[0_24px_60px_-20px_rgba(20,10,48,0.4)] ring-1 ring-black/10">
        <canvas
          ref={canvasRef}
          width={540}
          height={960}
          onClick={() => onPlayingChange(!isPlaying)}
          className="w-full h-full block cursor-pointer"
        />

        {/* Subtle center play affordance only when paused at start */}
        {!isPlaying && currentFrame === 0 && (
          <button
            type="button"
            onClick={() => onPlayingChange(true)}
            aria-label="Reproducir vista previa"
            className="absolute inset-0 flex items-center justify-center bg-black/15 hover:bg-black/25 transition-colors cursor-pointer group"
          >
            <span className="w-16 h-16 rounded-full bg-white/95 text-[#111827] flex items-center justify-center shadow-lg transition-transform duration-150 group-hover:scale-105">
              <Play className="w-7 h-7 fill-current ml-0.5" />
            </span>
          </button>
        )}
      </div>

      {/* Transport & Timeline Controls */}
      <div className="w-full max-w-[460px] mt-5 bg-white border border-[#E4E7EC] rounded-xl p-3.5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPlayingChange(!isPlaying)}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              className="w-9 h-9 rounded-lg bg-[#3704B2] text-white hover:bg-[#2C038F] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Reiniciar al inicio"
              className="w-9 h-9 rounded-lg border border-[#E4E7EC] text-[#374151] hover:bg-[#F3F4F6] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Activar sonido' : 'Silenciar'}
              className="w-9 h-9 rounded-lg border border-[#E4E7EC] text-[#374151] hover:bg-[#F3F4F6] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="font-mono text-xs text-[#4B5563] tabular-nums whitespace-nowrap">
            <span className="text-[#111827] font-medium">
              {formatTime(currentFrame / fps)}
            </span>
            <span className="mx-1 text-[#9CA3AF]">/</span>
            <span>{formatTime(totalSec)}</span>
            <span className="mx-1.5 text-[#D1D5DB]">·</span>
            <span>{fps} fps</span>
          </div>
        </div>

        {/* Scrubber */}
        <input
          type="range"
          min={0}
          max={Math.max(1, totalFrames - 1)}
          value={currentFrame}
          onChange={handleScrub}
          aria-label="Línea de tiempo"
          className="studio-range w-full block cursor-pointer"
        />

        {/* Scene Strip Segments */}
        <div className="flex items-center gap-1 mt-2.5 h-6">
          {timings.map((t, idx) => {
            const widthPct = Math.max(
              3,
              (t.frames / Math.max(1, totalFrames)) * 100
            );
            const active = idx === selectedSceneIndex;
            const sc = project.scenes[idx];
            return (
              <button
                key={sc.id}
                type="button"
                title={`Escena ${idx + 1}: ${sc.text}`}
                onClick={() => {
                  onPlayingChange(false);
                  onSelectScene(idx);
                  onFrameChange(t.startFrame);
                }}
                style={{ width: `${widthPct}%` }}
                className={`h-full rounded transition-colors text-[10px] font-mono tabular-nums flex items-center justify-center cursor-pointer truncate px-0.5 ${
                  active
                    ? 'bg-[#3704B2] text-white'
                    : sc.kind !== 'content'
                    ? 'bg-[#EDE9FE] text-[#3704B2] hover:bg-[#DDD6FE]'
                    : sc.hasAudio
                    ? 'bg-[#E2E8F0] text-[#1F2937] hover:bg-[#CBD5E1]'
                    : 'bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Quiet Metadata + Voice Action */}
        <div className="flex items-center justify-between gap-3 mt-3 pt-2.5 border-t border-[#F1F5F9] text-xs text-[#6B7280]">
          <span className="truncate">
            Escena {selectedSceneIndex + 1} de {project.scenes.length}
            {activeTiming ? ` · ${activeTiming.durationSec.toFixed(1)} s` : ''}
            {` · Voz ${audioCount}/${project.scenes.length}`}
          </span>

          {onGenerateAllVoices && (!allHaveAudio || isGeneratingVoices) && (
            <button
              type="button"
              disabled={isGeneratingVoices}
              onClick={onGenerateAllVoices}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3704B2] hover:text-[#2C038F] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isGeneratingVoices ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    {voiceProgress
                      ? `Voz ${voiceProgress.done}/${voiceProgress.total}`
                      : 'Generando voz…'}
                  </span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  <span>
                    {audioCount === 0
                      ? 'Generar voz'
                      : 'Completar voces'}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
