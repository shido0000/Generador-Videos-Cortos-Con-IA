'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { motion } from 'motion/react';
import { decodeAndTrimSceneWav } from '@/lib/audio';
import { VOICE_OPTIONS, createDefaultDemoProject } from '@/lib/presets';
import {
  deleteProjectAudio,
  hydrateProjectAudio,
  loadLibraryProjects,
  saveLibraryProjects,
  saveSceneAudio,
} from '@/lib/storage';
import {
  FPS,
  SceneSpec,
  StudioView,
  VideoProject,
  VoiceId,
  computeFramesForScene,
  computeTimings,
  estimateSpeechSeconds,
} from '@/lib/types';
import ContactSheetView from './ContactSheetView';
import ExportModal from './ExportModal';
import LibraryView from './LibraryView';
import PromptComposer, { GenerateConfig } from './PromptComposer';
import SceneInspector from './SceneInspector';
import VideoCanvasPlayer from './VideoCanvasPlayer';

export default function StudioApp() {
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [activeProject, setActiveProject] = useState<VideoProject>(() =>
    createDefaultDemoProject()
  );
  const [view, setView] = useState<StudioView>('studio');
  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isGeneratingVoices, setIsGeneratingVoices] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [regeneratingIndex, setRegeneratingIndex] = useState<number | null>(
    null
  );

  // Hydrate saved projects on mount
  useEffect(() => {
    let active = true;
    const saved = loadLibraryProjects();
    if (saved.length > 0) {
      hydrateProjectAudio(saved[0]).then((hydrated) => {
        if (!active) return;
        setProjects(saved);
        setActiveProject(hydrated);
      });
    } else {
      const demo = createDefaultDemoProject();
      saveLibraryProjects([demo]);
      Promise.resolve().then(() => {
        if (!active) return;
        setProjects([demo]);
        setActiveProject(demo);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const persistProject = useCallback((updated: VideoProject) => {
    const stamped = { ...updated, updatedAt: Date.now() };
    setActiveProject(stamped);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === stamped.id);
      const next = exists
        ? prev.map((p) => (p.id === stamped.id ? stamped : p))
        : [stamped, ...prev];
      saveLibraryProjects(next);
      return next;
    });
  }, []);

  const synthesizeSingleSceneVoice = async (
    scene: SceneSpec,
    voice: VoiceId,
    voiceStyle: string
  ): Promise<SceneSpec> => {
    const res = await fetch('/api/generate-voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: scene.ttsText || scene.text,
        voice,
        style: voiceStyle,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Error generando el audio.');
    }

    const decoded = await decodeAndTrimSceneWav(
      data.audioBase64,
      scene.kind,
      FPS
    );
    await saveSceneAudio(scene.id, data.audioBase64);

    return {
      ...scene,
      audioBase64: data.audioBase64,
      hasAudio: true,
      speechDuration: decoded.speechDuration,
      frames: decoded.frames,
    };
  };

  const generateVoicesForProject = async (
    project: VideoProject,
    onlyMissing = true
  ) => {
    setIsGeneratingVoices(true);
    setErrorMessage(null);
    const indices = project.scenes
      .map((s, idx) => (!onlyMissing || !s.audioBase64 ? idx : -1))
      .filter((i) => i >= 0);

    if (indices.length === 0) {
      setIsGeneratingVoices(false);
      return project;
    }

    setVoiceProgress({ done: 0, total: indices.length });
    const nextScenes = [...project.scenes];
    let done = 0;

    for (const idx of indices) {
      try {
        setStatusMessage(
          `Generando voz ${done + 1} de ${indices.length}…`
        );
        nextScenes[idx] = await synthesizeSingleSceneVoice(
          nextScenes[idx],
          project.voice,
          project.voiceStyle
        );
        done++;
        setVoiceProgress({ done, total: indices.length });
        persistProject({ ...project, scenes: [...nextScenes] });
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo generar la voz de una escena.'
        );
        break;
      }
    }

    setIsGeneratingVoices(false);
    setVoiceProgress(null);
    return { ...project, scenes: nextScenes };
  };

  const handleGenerate = async (config: GenerateConfig) => {
    setIsPlaying(false);
    setIsGenerating(true);
    setErrorMessage(null);
    setStatusMessage('Escribiendo guion y diseñando escenas…');

    try {
      const voiceInfo =
        VOICE_OPTIONS.find((v) => v.id === config.voice) ?? VOICE_OPTIONS[0];

      const res = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: config.topic,
          sceneCount: config.sceneCount,
          themePreset: config.themePreset,
          includeOutro: config.includeOutro,
          outroLine: config.outroLine,
          ctaLine: config.ctaLine,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Error generando el guion.');
      }

      const now = Date.now();
      const newProject: VideoProject = {
        id: `proj-${now}`,
        title: data.title || config.topic.slice(0, 48),
        topic: config.topic,
        themePreset: config.themePreset,
        voice: config.voice,
        voiceStyle: voiceInfo.defaultStyle,
        fps: FPS,
        width: 1080,
        height: 1920,
        outroPrimaryColor: '#3704B2',
        outroSecondaryColor: '#3A06B6',
        outroLogoDataUrl: activeProject.outroLogoDataUrl ?? null,
        outroBrandText: data.outroBrandText || activeProject.outroBrandText,
        outroCtaText: config.ctaLine || '¡Suscríbete!',
        scenes: data.scenes,
        createdAt: now,
        updatedAt: now,
      };

      persistProject(newProject);
      setSelectedSceneIndex(0);
      setCurrentFrame(0);

      if (config.autoGenerateVoices) {
        await generateVoicesForProject(newProject, false);
      }

      setStatusMessage(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo generar el video.'
      );
      setStatusMessage(null);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateScene = (idx: number, patch: Partial<SceneSpec>) => {
    const nextScenes = activeProject.scenes.map((s, i) =>
      i === idx ? { ...s, ...patch } : s
    );
    persistProject({ ...activeProject, scenes: nextScenes });
  };

  const handleRegenerateVoice = async (idx: number) => {
    const scene = activeProject.scenes[idx];
    if (!scene) return;
    setIsPlaying(false);
    setRegeneratingIndex(idx);
    setErrorMessage(null);
    try {
      const updatedScene = await synthesizeSingleSceneVoice(
        scene,
        activeProject.voice,
        activeProject.voiceStyle
      );
      const nextScenes = activeProject.scenes.map((s, i) =>
        i === idx ? updatedScene : s
      );
      persistProject({ ...activeProject, scenes: nextScenes });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo regenerar la voz de la escena.'
      );
    } finally {
      setRegeneratingIndex(null);
    }
  };

  const handleMoveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= activeProject.scenes.length) return;
    const next = [...activeProject.scenes];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    persistProject({ ...activeProject, scenes: next });
    setSelectedSceneIndex(target);
  };

  const handleAddScene = () => {
    const base = activeProject.scenes[selectedSceneIndex] ?? activeProject.scenes[0];
    const text = 'Y aquí viene el detalle que casi nadie imagina.';
    const est = estimateSpeechSeconds(text);
    const added: SceneSpec = {
      id: `scene-${Date.now()}`,
      kind: 'content',
      text,
      environment: base?.environment || 'forest',
      layout: 'hero_center',
      primaryProp: base?.primaryProp || 'bulb',
      primaryMood: 'wow',
      showNetwork: false,
      networkColor: '#FFD84A',
      overlay: 'sparks',
      camera: 'zoom_in',
      speechDuration: est,
      frames: computeFramesForScene(est, 'content', FPS),
      hasAudio: false,
    };
    const next = [...activeProject.scenes];
    const insertAt = Math.min(next.length, selectedSceneIndex + 1);
    next.splice(insertAt, 0, added);
    persistProject({ ...activeProject, scenes: next });
    setSelectedSceneIndex(insertAt);
  };

  const handleDeleteScene = (idx: number) => {
    if (activeProject.scenes.length <= 2) return;
    const next = activeProject.scenes.filter((_, i) => i !== idx);
    persistProject({ ...activeProject, scenes: next });
    setSelectedSceneIndex(Math.max(0, Math.min(idx, next.length - 1)));
  };

  const handleOpenProject = async (project: VideoProject) => {
    setIsPlaying(false);
    const hydrated = await hydrateProjectAudio(project);
    setActiveProject(hydrated);
    setSelectedSceneIndex(0);
    setCurrentFrame(0);
    setView('studio');
  };

  const handleDuplicateProject = (project: VideoProject) => {
    const now = Date.now();
    const copy: VideoProject = {
      ...project,
      id: `proj-${now}`,
      title: `${project.title} (copia)`,
      createdAt: now,
      updatedAt: now,
      scenes: project.scenes.map((s, i) => ({
        ...s,
        id: `scene-${now}-${i}`,
        audioBase64: undefined,
        hasAudio: false,
      })),
    };
    persistProject(copy);
  };

  const handleDeleteProject = async (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (target) await deleteProjectAudio(target);
    const next = projects.filter((p) => p.id !== id);
    setProjects(next);
    saveLibraryProjects(next);
    if (activeProject.id === id && next[0]) {
      handleOpenProject(next[0]);
    }
  };

  const handleJumpToScene = (idx: number) => {
    setIsPlaying(false);
    const { timings } = computeTimings(activeProject.scenes, activeProject.fps || FPS);
    setSelectedSceneIndex(idx);
    if (timings[idx]) {
      setCurrentFrame(timings[idx].startFrame);
    }
    setView('studio');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111827]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC] px-6 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setView('studio')}
          className="font-display text-lg font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Estudio Corto
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'studio', label: 'Estudio' },
              { id: 'scenes', label: 'Escenas' },
              { id: 'library', label: 'Biblioteca' },
            ] as const
          ).map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#111827]'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute left-0 right-0 -bottom-[19px] h-[2px] bg-[#3704B2]"
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setIsExportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3704B2] text-white text-xs font-medium hover:bg-[#2C038F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar video</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {view === 'studio' && (
          <div className="flex-1 w-full max-w-[1520px] mx-auto px-4 lg:px-6 py-5 grid grid-cols-1 lg:grid-cols-[360px_1fr_340px] gap-5 items-start">
            <div className="lg:sticky lg:top-[84px] lg:h-[calc(100vh-108px)]">
              <PromptComposer
                defaultVoice={activeProject.voice}
                defaultTheme={activeProject.themePreset}
                outroLogoDataUrl={activeProject.outroLogoDataUrl}
                outroBrandText={activeProject.outroBrandText}
                outroCtaText={activeProject.outroCtaText}
                onOutroLogoChange={(dataUrl) =>
                  persistProject({
                    ...activeProject,
                    outroLogoDataUrl: dataUrl,
                  })
                }
                onOutroBrandTextChange={(text) =>
                  persistProject({ ...activeProject, outroBrandText: text })
                }
                onOutroCtaTextChange={(text) =>
                  persistProject({ ...activeProject, outroCtaText: text })
                }
                onGenerate={handleGenerate}
                isGenerating={isGenerating}
                statusMessage={statusMessage}
                errorMessage={errorMessage}
              />
            </div>

            <div className="flex flex-col items-center justify-center py-1 min-w-0">
              <div className="text-center mb-3 max-w-md px-2">
                <h2 className="font-display text-base font-semibold text-[#111827] truncate">
                  {activeProject.title}
                </h2>
              </div>
              <VideoCanvasPlayer
                project={activeProject}
                currentFrame={currentFrame}
                onFrameChange={setCurrentFrame}
                selectedSceneIndex={selectedSceneIndex}
                onSelectScene={setSelectedSceneIndex}
                isPlaying={isPlaying}
                onPlayingChange={setIsPlaying}
                onGenerateAllVoices={() =>
                  generateVoicesForProject(activeProject, true)
                }
                isGeneratingVoices={isGeneratingVoices}
                voiceProgress={voiceProgress}
              />
            </div>

            <div className="lg:sticky lg:top-[84px] lg:h-[calc(100vh-108px)]">
              <SceneInspector
                scenes={activeProject.scenes}
                selectedIndex={selectedSceneIndex}
                onSelectIndex={(idx) => handleJumpToScene(idx)}
                onUpdateScene={handleUpdateScene}
                onRegenerateVoice={handleRegenerateVoice}
                onMoveScene={handleMoveScene}
                onAddScene={handleAddScene}
                onDeleteScene={handleDeleteScene}
                regeneratingIndex={regeneratingIndex}
              />
            </div>
          </div>
        )}

        {view === 'scenes' && (
          <ContactSheetView
            project={activeProject}
            onJumpToScene={handleJumpToScene}
            onRegenerateVoice={handleRegenerateVoice}
            regeneratingIndex={regeneratingIndex}
          />
        )}

        {view === 'library' && (
          <LibraryView
            projects={projects}
            activeProjectId={activeProject.id}
            onOpenProject={handleOpenProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onCreateNew={() => setView('studio')}
          />
        )}
      </main>

      <ExportModal
        open={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        project={activeProject}
      />
    </div>
  );
}
