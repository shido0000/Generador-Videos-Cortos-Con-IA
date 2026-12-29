'use client';

import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  THEME_OPTIONS,
  TOPIC_SUGGESTIONS,
  VOICE_OPTIONS,
} from '@/lib/presets';
import { ThemePresetId, VoiceId } from '@/lib/types';

export interface GenerateConfig {
  topic: string;
  voice: VoiceId;
  themePreset: ThemePresetId;
  sceneCount: number;
  includeOutro: boolean;
  outroLine: string;
  ctaLine: string;
  autoGenerateVoices: boolean;
}

interface PromptComposerProps {
  defaultVoice: VoiceId;
  defaultTheme: ThemePresetId;
  outroLogoDataUrl?: string | null;
  outroBrandText: string;
  outroCtaText: string;
  onOutroLogoChange: (dataUrl: string | null) => void;
  onOutroBrandTextChange: (text: string) => void;
  onOutroCtaTextChange: (text: string) => void;
  onGenerate: (config: GenerateConfig) => void;
  isGenerating: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
}

export default function PromptComposer({
  defaultVoice,
  defaultTheme,
  outroLogoDataUrl,
  outroBrandText,
  outroCtaText,
  onOutroLogoChange,
  onOutroBrandTextChange,
  onOutroCtaTextChange,
  onGenerate,
  isGenerating,
  statusMessage,
  errorMessage,
}: PromptComposerProps) {
  const [topic, setTopic] = useState('');
  const [voice, setVoice] = useState<VoiceId>(defaultVoice);
  const [themePreset, setThemePreset] = useState<ThemePresetId>(defaultTheme);
  const [sceneCount, setSceneCount] = useState(8);
  const [includeOutro, setIncludeOutro] = useState(true);
  const [autoGenerateVoices, setAutoGenerateVoices] = useState(true);
  const [outroLine, setOutroLine] = useState(
    'Cosas que no sabías… y no necesitabas saber.'
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;
    onGenerate({
      topic: topic.trim(),
      voice,
      themePreset,
      sceneCount,
      includeOutro,
      outroLine,
      ctaLine: outroCtaText || '¡Suscríbete!',
      autoGenerateVoices,
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onOutroLogoChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <aside className="flex flex-col h-full bg-white border border-[#E4E7EC] rounded-2xl p-5 overflow-y-auto">
      <div className="mb-4">
        <h1 className="font-display text-xl font-semibold tracking-tight text-[#111827]">
          Nuevo video
        </h1>
        <p className="text-sm text-[#6B7280] mt-1 leading-relaxed">
          Describe el tema y se genera el guion, la animación vectorial, los
          subtítulos y la voz en español.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 flex-1">
        <div>
          <label
            htmlFor="video-topic"
            className="block text-xs font-medium text-[#374151] mb-1.5"
          >
            Tema o idea del video
          </label>
          <textarea
            id="video-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={4}
            placeholder="Ejemplo: ¿Por qué los pulpos tienen tres corazones y sangre azul?"
            className="w-full rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:bg-white focus:border-[#3704B2] focus:outline-none focus:ring-2 focus:ring-[#3704B2]/15 resize-none transition-colors"
          />
        </div>

        {/* Quick Topic Suggestions */}
        <div>
          <span className="block text-xs text-[#6B7280] mb-1.5">
            Ideas rápidas
          </span>
          <div className="flex flex-wrap gap-1.5">
            {TOPIC_SUGGESTIONS.slice(0, 4).map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setTopic(idea)}
                className="text-left text-xs text-[#374151] bg-[#F3F4F6] hover:bg-[#EDE9FE] hover:text-[#3704B2] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                {idea.replace(/\?$/, '')}
              </button>
            ))}
          </div>
        </div>

        {/* Voice & Visual Style */}
        <div className="grid grid-cols-1 gap-3 pt-2 border-t border-[#F1F5F9]">
          <div>
            <label
              htmlFor="voice-select"
              className="block text-xs font-medium text-[#374151] mb-1.5"
            >
              Voz de narración
            </label>
            <select
              id="voice-select"
              value={voice}
              onChange={(e) => setVoice(e.target.value as VoiceId)}
              className="w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#3704B2] focus:outline-none focus:ring-2 focus:ring-[#3704B2]/15"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — {v.description}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="theme-select"
              className="block text-xs font-medium text-[#374151] mb-1.5"
            >
              Estilo de escenario
            </label>
            <select
              id="theme-select"
              value={themePreset}
              onChange={(e) => setThemePreset(e.target.value as ThemePresetId)}
              className="w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#3704B2] focus:outline-none focus:ring-2 focus:ring-[#3704B2]/15"
            >
              {THEME_OPTIONS.map((th) => (
                <option key={th.id} value={th.id}>
                  {th.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="scene-count" className="font-medium text-[#374151]">
                Escenas de contenido
              </label>
              <span className="font-mono text-[#6B7280] tabular-nums">
                {sceneCount} escenas
              </span>
            </div>
            <input
              id="scene-count"
              type="range"
              min={5}
              max={10}
              value={sceneCount}
              onChange={(e) => setSceneCount(Number(e.target.value))}
              className="studio-range w-full cursor-pointer"
            />
          </div>
        </div>

        {/* Toggle Voices */}
        <label className="flex items-center justify-between gap-2 text-xs text-[#374151] py-1 cursor-pointer select-none">
          <span>Generar voces automáticamente</span>
          <input
            type="checkbox"
            checked={autoGenerateVoices}
            onChange={(e) => setAutoGenerateVoices(e.target.checked)}
            className="w-4 h-4 accent-[#3704B2] rounded cursor-pointer"
          />
        </label>

        {/* Collapsible Outro & Logo Settings */}
        <div className="border-t border-[#F1F5F9] pt-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-[#374151] py-1.5 hover:text-[#111827] cursor-pointer"
          >
            <span>Cierre y logo personalizado</span>
            {showAdvanced ? (
              <ChevronUp className="w-4 h-4 text-[#6B7280]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#6B7280]" />
            )}
          </button>

          {showAdvanced && (
            <div className="flex flex-col gap-3 mt-2 pb-1">
              <label className="flex items-center justify-between gap-2 text-xs text-[#4B5563] cursor-pointer">
                <span>Incluir cierre animado con logo</span>
                <input
                  type="checkbox"
                  checked={includeOutro}
                  onChange={(e) => setIncludeOutro(e.target.checked)}
                  className="w-4 h-4 accent-[#3704B2] rounded cursor-pointer"
                />
              </label>

              {includeOutro && (
                <>
                  <div>
                    <span className="block text-xs text-[#6B7280] mb-1.5">
                      Logo final (logo.png)
                    </span>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    {outroLogoDataUrl ? (
                      <div className="flex items-center gap-3 p-2 rounded-lg bg-[#F9FAFB] border border-[#E4E7EC]">
                        <img
                          src={outroLogoDataUrl}
                          alt="Logo cargado"
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-contain rounded bg-[#3704B2] p-1"
                        />
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="text-xs font-medium text-[#3704B2] hover:underline cursor-pointer"
                        >
                          Cambiar
                        </button>
                        <button
                          type="button"
                          onClick={() => onOutroLogoChange(null)}
                          aria-label="Quitar logo"
                          className="ml-auto text-[#6B7280] hover:text-[#DC2626] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-dashed border-[#D0D5DD] text-xs font-medium text-[#4B5563] hover:border-[#3704B2] hover:text-[#3704B2] transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>Subir imagen de logo</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="outro-brand"
                      className="block text-xs text-[#6B7280] mb-1"
                    >
                      Texto del emblema (si no subes logo)
                    </label>
                    <input
                      id="outro-brand"
                      type="text"
                      value={outroBrandText.replace(/\n/g, ' / ')}
                      onChange={(e) =>
                        onOutroBrandTextChange(
                          e.target.value.replace(/\s*\/\s*/g, '\n')
                        )
                      }
                      placeholder="Cosas que / no sabías"
                      className="w-full rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="outro-line"
                      className="block text-xs text-[#6B7280] mb-1"
                    >
                      Frase de cierre
                    </label>
                    <input
                      id="outro-line"
                      type="text"
                      value={outroLine}
                      onChange={(e) => setOutroLine(e.target.value)}
                      className="w-full rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="outro-cta"
                      className="block text-xs text-[#6B7280] mb-1"
                    >
                      Botón final
                    </label>
                    <input
                      id="outro-cta"
                      type="text"
                      value={outroCtaText}
                      onChange={(e) => onOutroCtaTextChange(e.target.value)}
                      placeholder="¡Suscríbete!"
                      className="w-full rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Status / Error */}
        {errorMessage && (
          <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#B91C1C]">
            {errorMessage}
          </div>
        )}

        {isGenerating && statusMessage && (
          <div className="rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] px-3 py-2 text-xs text-[#3704B2] flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="mt-auto pt-2">
          <button
            type="submit"
            disabled={!topic.trim() || isGenerating}
            className="w-full py-2.5 px-4 rounded-xl bg-[#3704B2] text-white text-sm font-medium hover:bg-[#2C038F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generando video…</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Generar video</span>
              </>
            )}
          </button>
        </div>
      </form>
    </aside>
  );
}
