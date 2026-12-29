'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Film, Search, Trash2 } from 'lucide-react';
import { FPS, VideoProject, computeTimings } from '@/lib/types';
import { renderProjectFrame } from '@/lib/vector-engine';

interface LibraryViewProps {
  projects: VideoProject[];
  activeProjectId: string;
  onOpenProject: (project: VideoProject) => void;
  onDuplicateProject: (project: VideoProject) => void;
  onDeleteProject: (id: string) => void;
  onCreateNew: () => void;
}

function ProjectThumb({ project }: { project: VideoProject }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!ctx) return;
    renderProjectFrame(ctx, project, Math.floor((project.scenes[0]?.frames || 60) * 0.65), {
      width: 180,
      height: 320,
    });
  }, [project]);

  return (
    <canvas
      ref={ref}
      width={180}
      height={320}
      className="w-20 aspect-[9/16] rounded-lg object-cover shrink-0 bg-[#140A30] border border-black/10"
    />
  );
}

export default function LibraryView({
  projects,
  activeProjectId,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onCreateNew,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) || p.topic.toLowerCase().includes(q)
    );
  }, [projects, query]);

  return (
    <section className="max-w-[1200px] mx-auto w-full px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827]">
            Biblioteca de videos
          </h1>
          <p className="text-sm text-[#6B7280] mt-1">
            {projects.length}{' '}
            {projects.length === 1 ? 'proyecto guardado' : 'proyectos guardados'}{' '}
            en este navegador
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar proyecto…"
            className="w-full rounded-lg border border-[#D0D5DD] bg-white pl-9 pr-3 py-2 text-sm text-[#111827] focus:border-[#3704B2] focus:outline-none focus:ring-2 focus:ring-[#3704B2]/15"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-12 text-center">
          <Film className="w-10 h-10 text-[#9CA3AF] mx-auto mb-3" />
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            No hay videos que coincidan
          </h2>
          <p className="text-sm text-[#6B7280] mt-1 mb-5">
            Crea un nuevo video desde el estudio o limpia tu búsqueda.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-4 py-2 rounded-lg bg-[#3704B2] text-white text-sm font-medium hover:bg-[#2C038F] transition-colors cursor-pointer"
          >
            Ir al estudio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((project) => {
            const { totalSec } = computeTimings(
              project.scenes,
              project.fps || FPS
            );
            const active = project.id === activeProjectId;
            const dateStr = new Date(project.updatedAt).toLocaleDateString(
              'es-ES',
              { day: 'numeric', month: 'short' }
            );
            return (
              <article
                key={project.id}
                className={`bg-white border rounded-2xl p-4 flex items-center gap-4 transition-colors ${
                  active ? 'border-[#3704B2]' : 'border-[#E4E7EC]'
                }`}
              >
                <ProjectThumb project={project} />
                <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                  <h2 className="font-display text-base font-semibold text-[#111827] truncate">
                    {project.title}
                  </h2>
                  <p className="text-xs text-[#6B7280] line-clamp-2 leading-relaxed">
                    {project.topic}
                  </p>
                  <p className="text-xs text-[#6B7280] font-mono tabular-nums mt-0.5">
                    {project.scenes.length} escenas · {totalSec.toFixed(1)} s ·{' '}
                    {dateStr}
                  </p>

                  <div className="flex items-center gap-3 mt-1.5 pt-2 border-t border-[#F1F5F9]">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="text-xs font-medium text-[#3704B2] hover:underline cursor-pointer"
                    >
                      {active ? 'Abierto en estudio' : 'Abrir'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(project)}
                      className="inline-flex items-center gap-1 text-xs text-[#4B5563] hover:text-[#111827] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Duplicar</span>
                    </button>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        aria-label={`Eliminar ${project.title}`}
                        className="ml-auto inline-flex items-center gap-1 text-xs text-[#6B7280] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
