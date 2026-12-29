'use client';

import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Mic,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CAMERA_OPTIONS,
  ENVIRONMENT_OPTIONS,
  LAYOUT_OPTIONS,
  MOOD_OPTIONS,
  NETWORK_SWATCHES,
  OVERLAY_OPTIONS,
  PROP_OPTIONS,
} from '@/lib/presets';
import {
  CameraType,
  EnvironmentType,
  FPS,
  LayoutType,
  MoodType,
  OverlayType,
  PropType,
  SceneSpec,
  computeFramesForScene,
  estimateSpeechSeconds,
} from '@/lib/types';

interface SceneInspectorProps {
  scenes: SceneSpec[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  onUpdateScene: (idx: number, patch: Partial<SceneSpec>) => void;
  onRegenerateVoice: (idx: number) => void;
  onMoveScene: (idx: number, dir: -1 | 1) => void;
  onAddScene: () => void;
  onDeleteScene: (idx: number) => void;
  regeneratingIndex: number | null;
}

export default function SceneInspector({
  scenes,
  selectedIndex,
  onSelectIndex,
  onUpdateScene,
  onRegenerateVoice,
  onMoveScene,
  onAddScene,
  onDeleteScene,
  regeneratingIndex,
}: SceneInspectorProps) {
  const scene = scenes[selectedIndex];
  if (!scene) return null;

  const isOutro = scene.kind !== 'content';
  const isRegen = regeneratingIndex === selectedIndex;

  const handleTextChange = (text: string) => {
    const patch: Partial<SceneSpec> = { text };
    if (!scene.hasAudio) {
      const est = estimateSpeechSeconds(text);
      patch.speechDuration = est;
      patch.frames = computeFramesForScene(est, scene.kind, FPS);
    }
    onUpdateScene(selectedIndex, patch);
  };

  return (
    <aside className="flex flex-col h-full bg-white border border-[#E4E7EC] rounded-2xl p-5 overflow-y-auto">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
        <div>
          <h2 className="font-display text-base font-semibold text-[#111827]">
            Escena {selectedIndex + 1} de {scenes.length}
          </h2>
          <p className="text-xs text-[#6B7280] font-mono tabular-nums mt-0.5">
            {(scene.frames / FPS).toFixed(1)} s · {scene.frames} cuadros
            {scene.hasAudio ? ' · Voz lista' : ' · Sin voz'}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={selectedIndex === 0}
            onClick={() => onMoveScene(selectedIndex, -1)}
            aria-label="Mover escena arriba"
            className="w-8 h-8 rounded-lg border border-[#E4E7EC] text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={selectedIndex === scenes.length - 1}
            onClick={() => onMoveScene(selectedIndex, 1)}
            aria-label="Mover escena abajo"
            className="w-8 h-8 rounded-lg border border-[#E4E7EC] text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onAddScene}
            aria-label="Añadir escena"
            className="w-8 h-8 rounded-lg border border-[#E4E7EC] text-[#4B5563] hover:bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={scenes.length <= 2}
            onClick={() => onDeleteScene(selectedIndex)}
            aria-label="Eliminar escena"
            className="w-8 h-8 rounded-lg border border-[#E4E7EC] text-[#4B5563] hover:bg-[#FEF2F2] hover:text-[#DC2626] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Scene Switcher */}
      <div className="flex items-center gap-1 overflow-x-auto py-2.5 border-b border-[#F1F5F9]">
        {scenes.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelectIndex(idx)}
            className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              idx === selectedIndex
                ? 'bg-[#3704B2] text-white'
                : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]'
            }`}
          >
            {idx + 1}
          </button>
        ))}
      </div>

      {/* Narration Text */}
      <div className="pt-3.5 flex flex-col gap-3">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="scene-text"
              className="text-xs font-medium text-[#374151]"
            >
              Texto narrado y subtítulo
            </label>
            <button
              type="button"
              disabled={isRegen}
              onClick={() => onRegenerateVoice(selectedIndex)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3704B2] hover:text-[#2C038F] disabled:opacity-50 cursor-pointer"
            >
              {isRegen ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
              <span>{scene.hasAudio ? 'Regenerar voz' : 'Generar voz'}</span>
            </button>
          </div>
          <textarea
            id="scene-text"
            rows={3}
            value={scene.text}
            onChange={(e) => handleTextChange(e.target.value)}
            className="w-full rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-2 text-sm text-[#111827] focus:bg-white focus:border-[#3704B2] focus:outline-none focus:ring-2 focus:ring-[#3704B2]/15 resize-none"
          />
        </div>

        {!isOutro ? (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-[#6B7280] mb-1">
                  Escenario
                </label>
                <select
                  value={scene.environment}
                  onChange={(e) =>
                    onUpdateScene(selectedIndex, {
                      environment: e.target.value as EnvironmentType,
                    })
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                >
                  {ENVIRONMENT_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#6B7280] mb-1">
                  Encuadre
                </label>
                <select
                  value={scene.layout}
                  onChange={(e) =>
                    onUpdateScene(selectedIndex, {
                      layout: e.target.value as LayoutType,
                    })
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                >
                  {LAYOUT_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-[#6B7280] mb-1">
                  Personaje principal
                </label>
                <select
                  value={scene.primaryProp}
                  onChange={(e) =>
                    onUpdateScene(selectedIndex, {
                      primaryProp: e.target.value as PropType,
                    })
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                >
                  {PROP_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#6B7280] mb-1">
                  Expresión
                </label>
                <select
                  value={scene.primaryMood}
                  onChange={(e) =>
                    onUpdateScene(selectedIndex, {
                      primaryMood: e.target.value as MoodType,
                    })
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                >
                  {MOOD_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-[#6B7280] mb-1">
                  Efecto animado
                </label>
                <select
                  value={scene.overlay}
                  onChange={(e) =>
                    onUpdateScene(selectedIndex, {
                      overlay: e.target.value as OverlayType,
                    })
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                >
                  {OVERLAY_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#6B7280] mb-1">
                  Cámara
                </label>
                <select
                  value={scene.camera}
                  onChange={(e) =>
                    onUpdateScene(selectedIndex, {
                      camera: e.target.value as CameraType,
                    })
                  }
                  className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#3704B2] focus:outline-none"
                >
                  {CAMERA_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Network Controls */}
            <div className="pt-2 border-t border-[#F1F5F9] flex flex-col gap-2.5">
              <label className="flex items-center justify-between text-xs text-[#374151] cursor-pointer">
                <span>Mostrar red de conexiones brillante</span>
                <input
                  type="checkbox"
                  checked={scene.showNetwork}
                  onChange={(e) =>
                    onUpdateScene(selectedIndex, {
                      showNetwork: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#3704B2] rounded cursor-pointer"
                />
              </label>

              <div>
                <span className="block text-xs text-[#6B7280] mb-1.5">
                  Color de pulsos y energía
                </span>
                <div className="flex items-center gap-2">
                  {NETWORK_SWATCHES.map((sw) => {
                    const active =
                      scene.networkColor.toUpperCase() === sw.hex.toUpperCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() =>
                          onUpdateScene(selectedIndex, { networkColor: sw.hex })
                        }
                        style={{ backgroundColor: sw.hex }}
                        className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                          active
                            ? 'ring-2 ring-offset-2 ring-[#3704B2] scale-110'
                            : 'ring-1 ring-black/10 hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {scene.showNetwork && (
                <div className="flex items-center gap-4 text-xs text-[#4B5563]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(scene.networkReverse)}
                      onChange={(e) =>
                        onUpdateScene(selectedIndex, {
                          networkReverse: e.target.checked,
                        })
                      }
                      className="w-3.5 h-3.5 accent-[#3704B2]"
                    />
                    <span>Invertir flujo</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(scene.networkDim)}
                      onChange={(e) =>
                        onUpdateScene(selectedIndex, {
                          networkDim: e.target.checked,
                        })
                      }
                      className="w-3.5 h-3.5 accent-[#3704B2]"
                    />
                    <span>Atenuar red</span>
                  </label>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-xl bg-[#F5F3FF] p-3 text-xs text-[#4B5563] leading-relaxed">
            Esta escena utiliza la pantalla de cierre animada con partículas y
            estrellas. Puedes editar su texto arriba o cambiar el logo en el
            panel izquierdo.
          </div>
        )}
      </div>
    </aside>
  );
}
